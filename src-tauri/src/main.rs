use std::collections::HashMap;
use std::sync::Arc;
use tauri::{Manager, Runtime, State};
use tokio::sync::RwLock;

mod models;
mod sync;
mod commands;
mod auth;
mod db;

use models::{Script, Scene, Character, User, SyncStatus};
use sync::SyncEngine;
use commands::*;
use auth::{AuthState, login, register, logout, get_stored_auth, set_api_key, get_api_key, validate_token};
use db::Db;

struct AppState {
    sync_engine: Arc<RwLock<SyncEngine>>,
    is_online: Arc<RwLock<bool>>,
}

fn main() {
    run();
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_store::Builder::new().build())
        .manage(AppState {
            sync_engine: Arc::new(RwLock::new(SyncEngine::new())),
            is_online: Arc::new(RwLock::new(true)),
        })
        .manage(AuthState::new())
        .setup(|app| {
            let db = Db::new(app.handle()).expect("failed to open database");
            // Run migrations
            let _ = db.with_conn(|conn| {
                conn.execute_batch(include_str!("../migrations/001_create_tables.sql"))?;
                conn.execute_batch(include_str!("../migrations/002_add_sync_columns.sql"))?;
                Ok(())
            });
            app.manage(db);

            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                let sync_engine = handle.state::<AppState>().sync_engine.clone();
                let is_online = handle.state::<AppState>().is_online.clone();
                let auth_state = handle.state::<AuthState>();
                let mut interval = tokio::time::interval(tokio::time::Duration::from_secs(30));
                loop {
                    interval.tick().await;
                    let online = *is_online.read().await;
                    if online {
                        let mut engine = sync_engine.write().await;
                        if let Err(e) = engine.sync_all(&handle, auth_state.inner(), &handle.state::<Db>()).await {
                            eprintln!("Background sync failed: {}", e);
                        }
                    }
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_scripts,
            get_script,
            create_script,
            update_script,
            delete_script,
            get_scenes,
            create_scene,
            update_scene,
            delete_scene,
            get_characters,
            create_character,
            update_character,
            delete_character,
            sync_now,
            get_sync_status,
            check_online_status,
            export_script,
            import_script,
            login,
            register,
            logout,
            get_stored_auth,
            set_api_key,
            get_api_key,
            validate_token,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
