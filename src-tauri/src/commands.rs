use tauri::{AppHandle, Manager, State, command};
use crate::models::*;
use crate::AppState;
use crate::auth::AuthState;
use crate::Db;
use printpdf::*;
use quick_xml::se::to_string as xml_to_string;
use std::io::Cursor;
use base64::{Engine as _, engine::general_purpose};
use rusqlite::params;

fn map_script(row: &rusqlite::Row) -> rusqlite::Result<Script> {
    Ok(Script {
        id: row.get::<_, String>("id")?.parse().map_err(|_| rusqlite::Error::InvalidColumnType(0, "id".to_string(), rusqlite::types::Type::Text))?,
        user_id: row.get::<_, String>("user_id")?.parse().map_err(|_| rusqlite::Error::InvalidColumnType(0, "user_id".to_string(), rusqlite::types::Type::Text))?,
        title: row.get("title")?,
        logline: row.get::<_, Option<String>>("logline")?,
        genre: row.get::<_, Option<String>>("genre")?,
        format: row.get("format")?,
        content: row.get("content")?,
        page_count: row.get::<_, i32>("page_count")?,
        status: row.get("status")?,
        is_public: row.get::<_, i32>("is_public")? != 0,
        settings: serde_json::from_str(&row.get::<_, String>("settings")?).map_err(|_| rusqlite::Error::InvalidColumnType(0, "settings".to_string(), rusqlite::types::Type::Text))?,
        created_at: row.get::<_, String>("created_at")?.parse().map_err(|_| rusqlite::Error::InvalidColumnType(0, "created_at".to_string(), rusqlite::types::Type::Text))?,
        updated_at: row.get::<_, String>("updated_at")?.parse().map_err(|_| rusqlite::Error::InvalidColumnType(0, "updated_at".to_string(), rusqlite::types::Type::Text))?,
        synced_at: row.get::<_, Option<String>>("synced_at")?.map(|s| s.parse().map_err(|_| rusqlite::Error::InvalidColumnType(0, "synced_at".to_string(), rusqlite::types::Type::Text))).transpose()?,
        sync_status: serde_json::from_str(&row.get::<_, String>("sync_status")?).map_err(|_| rusqlite::Error::InvalidColumnType(0, "sync_status".to_string(), rusqlite::types::Type::Text))?,
        version: row.get::<_, i32>("version")?,
    })
}

fn map_scene(row: &rusqlite::Row) -> rusqlite::Result<Scene> {
    Ok(Scene {
        id: row.get::<_, String>("id")?.parse().map_err(|_| rusqlite::Error::InvalidColumnType(0, "id".to_string(), rusqlite::types::Type::Text))?,
        script_id: row.get::<_, String>("script_id")?.parse().map_err(|_| rusqlite::Error::InvalidColumnType(0, "script_id".to_string(), rusqlite::types::Type::Text))?,
        scene_number: row.get::<_, i32>("scene_number")?,
        heading: row.get("heading")?,
        location: row.get("location")?,
        time_of_day: row.get("time_of_day")?,
        content: row.get("content")?,
        page_start: row.get::<_, Option<i32>>("page_start")?,
        page_end: row.get::<_, Option<i32>>("page_end")?,
        created_at: row.get::<_, String>("created_at")?.parse().map_err(|_| rusqlite::Error::InvalidColumnType(0, "created_at".to_string(), rusqlite::types::Type::Text))?,
        updated_at: row.get::<_, String>("updated_at")?.parse().map_err(|_| rusqlite::Error::InvalidColumnType(0, "updated_at".to_string(), rusqlite::types::Type::Text))?,
        synced_at: row.get::<_, Option<String>>("synced_at")?.map(|s| s.parse().map_err(|_| rusqlite::Error::InvalidColumnType(0, "synced_at".to_string(), rusqlite::types::Type::Text))).transpose()?,
        sync_status: serde_json::from_str(&row.get::<_, String>("sync_status")?).map_err(|_| rusqlite::Error::InvalidColumnType(0, "sync_status".to_string(), rusqlite::types::Type::Text))?,
        version: row.get::<_, i32>("version")?,
    })
}

fn map_character(row: &rusqlite::Row) -> rusqlite::Result<Character> {
    Ok(Character {
        id: row.get::<_, String>("id")?.parse().map_err(|_| rusqlite::Error::InvalidColumnType(0, "id".to_string(), rusqlite::types::Type::Text))?,
        script_id: row.get::<_, String>("script_id")?.parse().map_err(|_| rusqlite::Error::InvalidColumnType(0, "script_id".to_string(), rusqlite::types::Type::Text))?,
        name: row.get("name")?,
        description: row.get::<_, Option<String>>("description")?,
        personality: row.get::<_, Option<String>>("personality")?,
        backstory: row.get::<_, Option<String>>("backstory")?,
        voice_notes: row.get::<_, Option<String>>("voice_notes")?,
        is_main: row.get::<_, i32>("is_main")? != 0,
        created_at: row.get::<_, String>("created_at")?.parse().map_err(|_| rusqlite::Error::InvalidColumnType(0, "created_at".to_string(), rusqlite::types::Type::Text))?,
        updated_at: row.get::<_, String>("updated_at")?.parse().map_err(|_| rusqlite::Error::InvalidColumnType(0, "updated_at".to_string(), rusqlite::types::Type::Text))?,
        synced_at: row.get::<_, Option<String>>("synced_at")?.map(|s| s.parse().map_err(|_| rusqlite::Error::InvalidColumnType(0, "synced_at".to_string(), rusqlite::types::Type::Text))).transpose()?,
        sync_status: serde_json::from_str(&row.get::<_, String>("sync_status")?).map_err(|_| rusqlite::Error::InvalidColumnType(0, "sync_status".to_string(), rusqlite::types::Type::Text))?,
        version: row.get::<_, i32>("version")?,
    })
}

#[command]
pub async fn get_scripts(state: State<'_, Db>) -> Result<Vec<Script>, String> {
    state.with_conn(|conn| {
        let mut stmt = conn.prepare("SELECT * FROM scripts ORDER BY updated_at DESC")?;
        let scripts: Vec<Script> = stmt.query_map([], |row| map_script(row))?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        Ok(scripts)
    }).await.map_err(|e| e.to_string())
}

#[command]
pub async fn get_script(state: State<'_, Db>, id: String) -> Result<Option<Script>, String> {
    state.with_conn(move |conn| {
        match conn.query_row("SELECT * FROM scripts WHERE id = ?1", [id], |row| map_script(row)) {
            Ok(script) => Ok(Some(script)),
            Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
            Err(e) => Err(e),
        }
    }).await
}

#[command]
pub async fn create_script(state: State<'_, Db>, request: CreateScriptRequest) -> Result<Script, String> {
    state.with_conn(|conn| {
        let id = uuid::Uuid::new_v4();
        let now = chrono::Utc::now();
        let user_id = uuid::Uuid::new_v4();

        let script = Script {
            id,
            user_id,
            title: request.title,
            logline: request.logline,
            genre: request.genre,
            format: request.format.unwrap_or_else(|| "fountain".to_string()),
            content: String::new(),
            page_count: 0,
            status: "draft".to_string(),
            is_public: false,
            settings: serde_json::json!({}),
            created_at: now,
            updated_at: now,
            synced_at: None,
            sync_status: SyncStatus::Pending,
            version: 1,
        };

        conn.execute(
            "INSERT INTO scripts (id, user_id, title, logline, genre, format, content, page_count, 
             status, is_public, settings, created_at, updated_at, synced_at, sync_status, version)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)",
            params![
                script.id.to_string(), script.user_id.to_string(), script.title,
                script.logline.clone().unwrap_or_default(), script.genre.clone().unwrap_or_default(),
                script.format, script.content, script.page_count.to_string(),
                script.status, script.is_public.to_string(), script.settings.to_string(),
                script.created_at.to_rfc3339(), script.updated_at.to_rfc3339(),
                script.synced_at.map(|d| d.to_rfc3339()).unwrap_or_default(),
                serde_json::to_string(&script.sync_status).unwrap(),
                script.version.to_string()
            ]
        )?;

        Ok(script)
    }).await
}

#[command]
pub async fn update_script(state: State<'_, Db>, id: String, request: UpdateScriptRequest) -> Result<Script, String> {
    let id_for_query = id.clone();
    let script_opt: Option<Script> = state.with_conn(move |conn| {
        Ok(conn.query_row("SELECT * FROM scripts WHERE id = ?1", [id_for_query.clone()], |row| map_script(row)).ok())
    }).await?;
    let mut script = script_opt.ok_or("Script not found")?;

    let now = chrono::Utc::now();
    if let Some(title) = request.title { script.title = title; }
    if let Some(logline) = request.logline { script.logline = Some(logline); }
    if let Some(genre) = request.genre { script.genre = Some(genre); }
    if let Some(content) = request.content { script.content = content; }
    if let Some(status) = request.status { script.status = status; }
    if let Some(settings) = request.settings { script.settings = settings; }

    script.updated_at = now;
    script.version += 1;
    script.sync_status = SyncStatus::Pending;

    let script_id = id;
    state.with_conn(move |conn| {
        conn.execute(
            "UPDATE scripts SET title = ?1, logline = ?2, genre = ?3, content = ?4, status = ?5, 
             settings = ?6, updated_at = ?7, sync_status = ?8, version = ?9 WHERE id = ?10",
            params![
                script.title, script.logline.clone().unwrap_or_default(), script.genre.clone().unwrap_or_default(),
                script.content, script.status, script.settings.to_string(),
                script.updated_at.to_rfc3339(),
                serde_json::to_string(&script.sync_status).unwrap(),
                script.version.to_string(), script_id
            ]
        )?;
        Ok(script)
    }).await
}

#[command]
pub async fn delete_script(state: State<'_, Db>, id: String) -> Result<(), String> {
    state.with_conn(|conn| {
        conn.execute("DELETE FROM scripts WHERE id = ?1", [id])
            ?;
        Ok(())
    }).await
}

#[command]
pub async fn get_scenes(state: State<'_, Db>, script_id: String) -> Result<Vec<Scene>, String> {
    state.with_conn(|conn| {
        let mut stmt = conn.prepare("SELECT * FROM scenes WHERE script_id = ?1 ORDER BY scene_number")?;
        let scenes: Vec<Scene> = stmt.query_map([script_id], |row| map_scene(row))?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        Ok(scenes)
    }).await.map_err(|e| e.to_string())
}

#[command]
pub async fn create_scene(state: State<'_, Db>, request: CreateSceneRequest) -> Result<Scene, String> {
    let CreateSceneRequest { script_id, scene_number, heading, location, time_of_day, content } = request;
    state.with_conn(move |conn| {
        let id = uuid::Uuid::new_v4();
        let now = chrono::Utc::now();

        let scene = Scene {
            id,
            script_id,
            scene_number,
            heading,
            location,
            time_of_day,
            content,
            page_start: None,
            page_end: None,
            created_at: now,
            updated_at: now,
            synced_at: None,
            sync_status: SyncStatus::Pending,
            version: 1,
        };

        conn.execute(
            "INSERT INTO scenes (id, script_id, scene_number, heading, location, time_of_day, content, 
             page_start, page_end, created_at, updated_at, synced_at, sync_status, version)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)",
            params![
                scene.id.to_string(), scene.script_id.to_string(), scene.scene_number.to_string(),
                scene.heading, scene.location, scene.time_of_day, scene.content,
                scene.page_start.unwrap_or(0).to_string(), scene.page_end.unwrap_or(0).to_string(),
                scene.created_at.to_rfc3339(), scene.updated_at.to_rfc3339(),
                scene.synced_at.map(|d| d.to_rfc3339()).unwrap_or_default(),
                serde_json::to_string(&scene.sync_status).unwrap(),
                scene.version.to_string()
            ]
        )?;

        Ok(scene)
    }).await
}

#[command]
pub async fn update_scene(state: State<'_, Db>, id: String, request: UpdateSceneRequest) -> Result<Scene, String> {
    let id_for_query = id.clone();
    let scene_opt: Option<Scene> = state.with_conn(move |conn| {
        Ok(conn.query_row("SELECT * FROM scenes WHERE id = ?1", [id_for_query.clone()], |row| map_scene(row)).ok())
    }).await?;
    let mut scene = scene_opt.ok_or("Scene not found")?;

    let now = chrono::Utc::now();
    if let Some(heading) = request.heading { scene.heading = heading; }
    if let Some(location) = request.location { scene.location = location; }
    if let Some(time_of_day) = request.time_of_day { scene.time_of_day = time_of_day; }
    if let Some(content) = request.content { scene.content = content; }

    scene.updated_at = now;
    scene.version += 1;
    scene.sync_status = SyncStatus::Pending;

    let scene_id = id;
    state.with_conn(move |conn| {
        conn.execute(
            "UPDATE scenes SET heading = ?1, location = ?2, time_of_day = ?3, content = ?4, 
             updated_at = ?5, sync_status = ?6, version = ?7 WHERE id = ?8",
            params![
                scene.heading, scene.location, scene.time_of_day, scene.content,
                scene.updated_at.to_rfc3339(),
                serde_json::to_string(&scene.sync_status).unwrap(),
                scene.version.to_string(), scene_id
            ]
        )?;
        Ok(scene)
    }).await
}

#[command]
pub async fn delete_scene(state: State<'_, Db>, id: String) -> Result<(), String> {
    state.with_conn(|conn| {
        conn.execute("DELETE FROM scenes WHERE id = ?1", [id])
            ?;
        Ok(())
    }).await
}

#[command]
pub async fn get_characters(state: State<'_, Db>, script_id: String) -> Result<Vec<Character>, String> {
    state.with_conn(|conn| {
        let mut stmt = conn.prepare("SELECT * FROM characters WHERE script_id = ?1 ORDER BY is_main DESC, name")?;
        let characters: Vec<Character> = stmt.query_map([script_id], |row| map_character(row))?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        Ok(characters)
    }).await.map_err(|e| e.to_string())
}

#[command]
pub async fn create_character(state: State<'_, Db>, request: CreateCharacterRequest) -> Result<Character, String> {
    let CreateCharacterRequest { script_id, name, description, personality, backstory, voice_notes, is_main } = request;
    state.with_conn(move |conn| {
        let id = uuid::Uuid::new_v4();
        let now = chrono::Utc::now();

        let character = Character {
            id,
            script_id,
            name,
            description,
            personality,
            backstory,
            voice_notes,
            is_main: is_main.unwrap_or(false),
            created_at: now,
            updated_at: now,
            synced_at: None,
            sync_status: SyncStatus::Pending,
            version: 1,
        };

        conn.execute(
            "INSERT INTO characters (id, script_id, name, description, personality, backstory, 
             voice_notes, is_main, created_at, updated_at, synced_at, sync_status, version)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)",
            params![
                character.id.to_string(), character.script_id.to_string(), character.name,
                character.description.clone().unwrap_or_default(), character.personality.clone().unwrap_or_default(),
                character.backstory.clone().unwrap_or_default(), character.voice_notes.clone().unwrap_or_default(),
                character.is_main.to_string(), character.created_at.to_rfc3339(),
                character.updated_at.to_rfc3339(),
                character.synced_at.map(|d| d.to_rfc3339()).unwrap_or_default(),
                serde_json::to_string(&character.sync_status).unwrap(),
                character.version.to_string()
            ]
        )?;

        Ok(character)
    }).await
}

#[command]
pub async fn update_character(state: State<'_, Db>, id: String, request: UpdateCharacterRequest) -> Result<Character, String> {
    let id_for_query = id.clone();
    let character_opt: Option<Character> = state.with_conn(move |conn| {
        Ok(conn.query_row("SELECT * FROM characters WHERE id = ?1", [id_for_query.clone()], |row| map_character(row)).ok())
    }).await?;
    let mut character = character_opt.ok_or("Character not found")?;

    let now = chrono::Utc::now();
    if let Some(name) = request.name { character.name = name; }
    if let Some(description) = request.description { character.description = Some(description); }
    if let Some(personality) = request.personality { character.personality = Some(personality); }
    if let Some(backstory) = request.backstory { character.backstory = Some(backstory); }
    if let Some(voice_notes) = request.voice_notes { character.voice_notes = Some(voice_notes); }
    if let Some(is_main) = request.is_main { character.is_main = is_main; }

    character.updated_at = now;
    character.version += 1;
    character.sync_status = SyncStatus::Pending;

    let character_id = id;
    state.with_conn(move |conn| {
        conn.execute(
            "UPDATE characters SET name = ?1, description = ?2, personality = ?3, backstory = ?4, 
             voice_notes = ?5, is_main = ?6, updated_at = ?7, sync_status = ?8, version = ?9 WHERE id = ?10",
            params![
                character.name, character.description.clone().unwrap_or_default(),
                character.personality.clone().unwrap_or_default(), character.backstory.clone().unwrap_or_default(),
                character.voice_notes.clone().unwrap_or_default(), character.is_main.to_string(),
                character.updated_at.to_rfc3339(),
                serde_json::to_string(&character.sync_status).unwrap(),
                character.version.to_string(), character_id
            ]
        )?;
        Ok(character)
    }).await
}

#[command]
pub async fn delete_character(state: State<'_, Db>, id: String) -> Result<(), String> {
    state.with_conn(|conn| {
        conn.execute("DELETE FROM characters WHERE id = ?1", [id])
            ?;
        Ok(())
    }).await
}

#[command]
pub async fn sync_now(app: AppHandle, state: State<'_, AppState>, auth_state: State<'_, AuthState>, db: State<'_, Db>) -> Result<SyncStatusResponse, String> {
    let mut engine = state.sync_engine.write().await;
    engine.sync_all(&app, &auth_state, &db).await.map_err(|e| e.to_string())?;

    let pending: i64 = db.with_conn(|conn| {
        conn.query_row("SELECT COUNT(*) as count FROM scripts WHERE sync_status = 'pending'", [], |row| row.get::<_, i64>(0))
    }).await.map_err(|e| e.to_string())?;

    let conflict: i64 = db.with_conn(|conn| {
        conn.query_row("SELECT COUNT(*) as count FROM scripts WHERE sync_status = 'conflict'", [], |row| row.get::<_, i64>(0))
    }).await.map_err(|e| e.to_string())?;

    let error: i64 = db.with_conn(|conn| {
        conn.query_row("SELECT COUNT(*) as count FROM scripts WHERE sync_status = 'error'", [], |row| row.get::<_, i64>(0))
    }).await.map_err(|e| e.to_string())?;

    Ok(SyncStatusResponse {
        last_sync: engine.last_sync,
        pending_count: pending,
        conflict_count: conflict,
        error_count: error,
        is_online: *state.is_online.read().await,
        is_syncing: engine.is_syncing,
    })
}

#[command]
pub async fn get_sync_status(state: State<'_, AppState>, db: State<'_, Db>) -> Result<SyncStatusResponse, String> {
    let engine = state.sync_engine.read().await;

    let pending: i64 = db.with_conn(|conn| {
        conn.query_row("SELECT COUNT(*) as count FROM scripts WHERE sync_status = 'pending'", [], |row| row.get::<_, i64>(0))
    }).await.map_err(|e| e.to_string())?;

    let conflict: i64 = db.with_conn(|conn| {
        conn.query_row("SELECT COUNT(*) as count FROM scripts WHERE sync_status = 'conflict'", [], |row| row.get::<_, i64>(0))
    }).await.map_err(|e| e.to_string())?;

    let error: i64 = db.with_conn(|conn| {
        conn.query_row("SELECT COUNT(*) as count FROM scripts WHERE sync_status = 'error'", [], |row| row.get::<_, i64>(0))
    }).await.map_err(|e| e.to_string())?;

    Ok(SyncStatusResponse {
        last_sync: engine.last_sync,
        pending_count: pending,
        conflict_count: conflict,
        error_count: error,
        is_online: *state.is_online.read().await,
        is_syncing: engine.is_syncing,
    })
}

#[command]
pub async fn check_online_status(state: State<'_, AppState>) -> Result<bool, String> {
    let mut is_online = state.is_online.write().await;
    let client = reqwest::Client::new();
    let api_url = std::env::var("SCRIPTFLOW_API_URL")
        .unwrap_or_else(|_| "https://www.skriptflo.com".to_string());

    let online = client.get(&format!("{}/api/health", api_url))
        .timeout(std::time::Duration::from_secs(5))
        .send()
        .await
        .map(|r| r.status().is_success())
        .unwrap_or(false);

    *is_online = online;
    Ok(online)
}

#[command]
pub async fn export_script(state: State<'_, Db>, request: ExportScriptRequest) -> Result<String, String> {
    let script_id = request.script_id.to_string();
    let script_id_scene = script_id.clone();
    let script_id_char = script_id.clone();
    let script_opt: Option<Script> = state.with_conn(move |conn| {
        Ok(conn.query_row("SELECT * FROM scripts WHERE id = ?1", [script_id.clone()], |row| map_script(row)).ok())
    }).await?;
    let script = script_opt.ok_or("Script not found")?;

    let scenes: Vec<Scene> = state.with_conn(move |conn| {
        let mut stmt = conn.prepare("SELECT * FROM scenes WHERE script_id = ?1 ORDER BY scene_number")?;
        let scenes: Vec<Scene> = stmt.query_map([script_id_scene.clone()], |row| map_scene(row))?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        Ok(scenes)
    }).await.map_err(|e| e.to_string())?;

    let characters: Vec<Character> = state.with_conn(move |conn| {
        let mut stmt = conn.prepare("SELECT * FROM characters WHERE script_id = ?1")?;
        let characters: Vec<Character> = stmt.query_map([script_id_char.clone()], |row| map_character(row))?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        Ok(characters)
    }).await.map_err(|e| e.to_string())?;

    match request.format {
        ExportFormat::Json => {
            let export = serde_json::json!({
                "script": script,
                "scenes": scenes,
                "characters": characters,
                "exported_at": chrono::Utc::now().to_rfc3339(),
            });
            Ok(serde_json::to_string_pretty(&export).unwrap())
        }
        ExportFormat::Fountain => {
            let mut fountain = String::new();
            fountain.push_str(&format!("Title: {}\n", script.title));
            if let Some(logline) = &script.logline {
                fountain.push_str(&format!("Logline: {}\n", logline));
            }
            if let Some(genre) = &script.genre {
                fountain.push_str(&format!("Genre: {}\n", genre));
            }
            fountain.push_str("\n");

            for scene in scenes {
                fountain.push_str(&format!("{} {}\n\n", scene.heading, scene.content));
            }
            Ok(fountain)
        }
        ExportFormat::Pdf => {
            export_to_pdf(&script, &scenes, &characters)
        }
        ExportFormat::Fdx => {
            export_to_fdx(&script, &scenes, &characters)
        }
    }
}

fn export_to_pdf(script: &Script, scenes: &[Scene], characters: &[Character]) -> Result<String, String> {
    let (mut doc, page1, layer1) = PdfDocument::new("ScriptFlow Export", Mm(210.0), Mm(297.0), "Layer 1");
    let mut layer = doc.get_page(page1).get_layer(layer1);
    let font = doc.add_builtin_font(BuiltinFont::Courier).map_err(|e| e.to_string())?;
    let font_bold = doc.add_builtin_font(BuiltinFont::CourierBold).map_err(|e| e.to_string())?;

    let mut y = Mm(270.0);
    let left_margin = Mm(25.0);
    let line_height = Mm(5.0);

    layer.use_text(script.title.clone(), 24.0, left_margin, y, &font_bold);
    y -= line_height * 2.0;

    if let Some(logline) = &script.logline {
        layer.use_text(format!("Logline: {}", logline), 12.0, left_margin, y, &font);
        y -= line_height;
    }
    if let Some(genre) = &script.genre {
        layer.use_text(format!("Genre: {}", genre), 12.0, left_margin, y, &font);
        y -= line_height;
    }
    layer.use_text(format!("Format: {}", script.format), 12.0, left_margin, y, &font);
    y -= line_height;
    layer.use_text(format!("Pages: {}", script.page_count), 12.0, left_margin, y, &font);
    y -= line_height * 2.0;

    if !characters.is_empty() {
        layer.use_text("CHARACTERS", 14.0, left_margin, y, &font_bold);
        y -= line_height * 1.5;
        for char in characters {
            if char.is_main {
                layer.use_text(format!("* {}", char.name), 12.0, left_margin + Mm(5.0), y, &font_bold);
            } else {
                layer.use_text(format!("  {}", char.name), 12.0, left_margin + Mm(5.0), y, &font);
            }
            y -= line_height;
            if let Some(desc) = &char.description {
                layer.use_text(format!("    {}", desc), 10.0, left_margin + Mm(10.0), y, &font);
                y -= line_height;
            }
        }
        y -= line_height;
    }

    for scene in scenes {
        if y < Mm(30.0) {
            let (new_page, new_layer_idx) = doc.add_page(Mm(210.0), Mm(297.0), "Layer 1");
            layer = doc.get_page(new_page).get_layer(new_layer_idx);
            y = Mm(270.0);
            layer.use_text(scene.heading.clone(), 12.0, left_margin, y, &font_bold);
            y -= line_height;
            layer.use_text(scene.content.clone(), 12.0, left_margin, y, &font);
            y -= line_height * 1.5;
        } else {
            layer.use_text(scene.heading.clone(), 12.0, left_margin, y, &font_bold);
            y -= line_height;
            layer.use_text(scene.content.clone(), 12.0, left_margin, y, &font);
            y -= line_height * 1.5;
        }
    }

    let mut bytes = Vec::new();
    {
        let mut w = std::io::BufWriter::new(Cursor::new(&mut bytes));
        doc.save(&mut w).map_err(|e| e.to_string())?;
    }

    Ok(general_purpose::STANDARD.encode(bytes))
}

fn export_to_fdx(script: &Script, scenes: &[Scene], _characters: &[Character]) -> Result<String, String> {
    #[derive(serde::Serialize)]
    #[serde(rename = "FinalDraft")]
    struct FinalDraft {
        #[serde(rename = "@version")]
        version: String,
        #[serde(rename = "@type")]
        ftype: String,
        content: Content,
    }

    #[derive(serde::Serialize)]
    struct Content {
        #[serde(rename = "TitlePage")]
        title_page: TitlePage,
        #[serde(rename = "Paragraphs")]
        paragraphs: Vec<Paragraph>,
    }

    #[derive(serde::Serialize)]
    struct TitlePage {
        #[serde(rename = "Title")]
        title: String,
        #[serde(rename = "Authors", skip_serializing_if = "Option::is_none")]
        authors: Option<String>,
    }

    #[derive(serde::Serialize)]
    struct Paragraph {
        #[serde(rename = "@Type")]
        ptype: String,
        #[serde(rename = "$value")]
        text: String,
    }

    let mut paragraphs = Vec::new();

    paragraphs.push(Paragraph {
        ptype: "Title".to_string(),
        text: script.title.clone(),
    });

    if let Some(logline) = &script.logline {
        paragraphs.push(Paragraph {
            ptype: "Note".to_string(),
            text: format!("Logline: {}", logline),
        });
    }

    for scene in scenes {
        paragraphs.push(Paragraph {
            ptype: "Scene Heading".to_string(),
            text: scene.heading.clone(),
        });
        paragraphs.push(Paragraph {
            ptype: "Action".to_string(),
            text: scene.content.clone(),
        });
    }

    let final_draft = FinalDraft {
        version: "1.0".to_string(),
        ftype: "Script".to_string(),
        content: Content {
            title_page: TitlePage {
                title: script.title.clone(),
                authors: None,
            },
            paragraphs,
        },
    };

    let xml = xml_to_string(&final_draft).map_err(|e| e.to_string())?;
    Ok(xml)
}

#[command]
pub async fn import_script(state: State<'_, Db>, json: String) -> Result<Script, String> {
    let import: serde_json::Value = serde_json::from_str(&json).map_err(|e| e.to_string())?;

    let script_data = import.get("script").ok_or("Invalid import: missing script")?;
    let script: Script = serde_json::from_value(script_data.clone()).map_err(|e| e.to_string())?;

    let new_id = uuid::Uuid::new_v4();
    let now = chrono::Utc::now();

    let new_script = Script {
        id: new_id,
        user_id: script.user_id,
        title: format!("{} (Imported)", script.title),
        logline: script.logline,
        genre: script.genre,
        format: script.format,
        content: script.content,
        page_count: script.page_count,
        status: "draft".to_string(),
        is_public: false,
        settings: script.settings,
        created_at: now,
        updated_at: now,
        synced_at: None,
        sync_status: SyncStatus::Pending,
        version: 1,
    };

    let db_script = new_script.clone();
    state.with_conn(move |conn| {
        conn.execute(
            "INSERT INTO scripts (id, user_id, title, logline, genre, format, content, page_count, 
             status, is_public, settings, created_at, updated_at, synced_at, sync_status, version)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)",
            params![
                db_script.id.to_string(), db_script.user_id.to_string(), db_script.title,
                db_script.logline.clone().unwrap_or_default(), db_script.genre.clone().unwrap_or_default(),
                db_script.format, db_script.content, db_script.page_count.to_string(),
                db_script.status, db_script.is_public.to_string(), db_script.settings.to_string(),
                db_script.created_at.to_rfc3339(), db_script.updated_at.to_rfc3339(),
                db_script.synced_at.map(|d| d.to_rfc3339()).unwrap_or_default(),
                serde_json::to_string(&db_script.sync_status).unwrap(),
                db_script.version.to_string()
            ]
        )?;
        Ok(())
    }).await?;

    if let Some(scenes) = import.get("scenes").and_then(|s| s.as_array()) {
        for scene_data in scenes {
            if let Ok(mut scene) = serde_json::from_value::<Scene>(scene_data.clone()) {
                scene.id = uuid::Uuid::new_v4();
                scene.script_id = new_id;
                scene.created_at = now;
                scene.updated_at = now;
                scene.synced_at = None;
                scene.sync_status = SyncStatus::Pending;
                scene.version = 1;

                state.with_conn(move |conn| {
                    conn.execute(
                        "INSERT INTO scenes (id, script_id, scene_number, heading, location, time_of_day, content, 
                         page_start, page_end, created_at, updated_at, synced_at, sync_status, version)
                         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)",
                        params![
                            scene.id.to_string(), scene.script_id.to_string(), scene.scene_number.to_string(),
                            scene.heading, scene.location, scene.time_of_day, scene.content,
                            scene.page_start.unwrap_or(0).to_string(), scene.page_end.unwrap_or(0).to_string(),
                            scene.created_at.to_rfc3339(), scene.updated_at.to_rfc3339(),
                            scene.synced_at.map(|d| d.to_rfc3339()).unwrap_or_default(),
                            serde_json::to_string(&scene.sync_status).unwrap(),
                            scene.version.to_string()
                        ]
                    )?;
                    Ok(())
                }).await?;
            }
        }
    }

    if let Some(characters) = import.get("characters").and_then(|c| c.as_array()) {
        for char_data in characters {
            if let Ok(mut character) = serde_json::from_value::<Character>(char_data.clone()) {
                character.id = uuid::Uuid::new_v4();
                character.script_id = new_id;
                character.created_at = now;
                character.updated_at = now;
                character.synced_at = None;
                character.sync_status = SyncStatus::Pending;
                character.version = 1;

                state.with_conn(move |conn| {
                    conn.execute(
                        "INSERT INTO characters (id, script_id, name, description, personality, backstory, 
                         voice_notes, is_main, created_at, updated_at, synced_at, sync_status, version)
                         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)",
                        params![
                            character.id.to_string(), character.script_id.to_string(), character.name,
                            character.description.clone().unwrap_or_default(), character.personality.clone().unwrap_or_default(),
                            character.backstory.clone().unwrap_or_default(), character.voice_notes.clone().unwrap_or_default(),
                            character.is_main.to_string(), character.created_at.to_rfc3339(),
                            character.updated_at.to_rfc3339(),
                            character.synced_at.map(|d| d.to_rfc3339()).unwrap_or_default(),
                            serde_json::to_string(&character.sync_status).unwrap(),
                            character.version.to_string()
                        ]
                    )?;
                    Ok(())
                }).await?;
            }
        }
    }

    Ok(new_script)
}
