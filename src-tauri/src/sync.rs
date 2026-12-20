use std::collections::HashMap;
use std::sync::Arc;
use tauri::{AppHandle, Manager, State};
use tokio::sync::RwLock;
use reqwest::Client;
use uuid::Uuid;
use chrono::{DateTime, Utc};
use rusqlite::params;

use crate::models::*;
use crate::auth::AuthState;
use crate::Db;

pub struct SyncEngine {
    pub api_base_url: String,
    pub api_key: Option<String>,
    pub client: Client,
    pub is_syncing: bool,
    pub last_sync: Option<DateTime<Utc>>,
    pending_changes: HashMap<String, Vec<PendingChange>>,
}

#[derive(Debug, Clone)]
struct PendingChange {
    entity_type: String,
    entity_id: Uuid,
    operation: String,
    data: serde_json::Value,
    timestamp: DateTime<Utc>,
    retry_count: u32,
}

impl SyncEngine {
    pub fn new() -> Self {
        Self {
            api_base_url: std::env::var("SCRIPTFLOW_API_URL")
                .unwrap_or_else(|_| "https://www.skriptflo.com".to_string()),
            api_key: std::env::var("SCRIPTFLOW_API_KEY").ok(),
            client: Client::new(),
            is_syncing: false,
            last_sync: None,
            pending_changes: HashMap::new(),
        }
    }

    pub async fn sync_all(&mut self, app: &AppHandle, auth_state: &AuthState, db: &State<'_, Db>) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
        if self.is_syncing {
            return Ok(());
        }

        self.api_key = auth_state.get_api_key(app).await.ok().flatten();

        self.is_syncing = true;
        tracing::info!("Starting sync...");

        self.push_local_changes(db).await?;
        self.pull_remote_changes(db).await?;
        self.resolve_conflicts(db).await?;

        self.last_sync = Some(Utc::now());
        self.is_syncing = false;
        tracing::info!("Sync completed");
        Ok(())
    }

    async fn push_local_changes(&self, db: &State<'_, Db>) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
        let pending_scripts: Vec<Script> = db.with_conn(|conn| {
            let mut stmt = conn.prepare("SELECT * FROM scripts WHERE sync_status IN ('pending', 'conflict', 'error')")?;
            let scripts: Vec<Script> = stmt.query_map([], |row| {
                Ok(Script {
                    id: row.get::<_, String>("id")?.parse().unwrap(),
                    user_id: row.get::<_, String>("user_id")?.parse().unwrap(),
                    title: row.get("title")?,
                    logline: row.get::<_, Option<String>>("logline")?,
                    genre: row.get::<_, Option<String>>("genre")?,
                    format: row.get("format")?,
                    content: row.get("content")?,
                    page_count: row.get::<_, i32>("page_count")?,
                    status: row.get("status")?,
                    is_public: row.get::<_, i32>("is_public")? != 0,
                    settings: serde_json::from_str(&row.get::<_, String>("settings")?).unwrap(),
                    created_at: row.get::<_, String>("created_at")?.parse().unwrap(),
                    updated_at: row.get::<_, String>("updated_at")?.parse().unwrap(),
                    synced_at: row.get::<_, Option<String>>("synced_at")?.map(|s| s.parse().unwrap()),
                    sync_status: serde_json::from_str(&row.get::<_, String>("sync_status")?).unwrap(),
                    version: row.get::<_, i32>("version")?,
                })
            })?.collect::<rusqlite::Result<Vec<_>>>()?;
            Ok(scripts)
        }).await?;

        for script in pending_scripts {
            let script_id = script.id.to_string();
            let script_clone = script.clone();
            let result = self.push_script(script_clone).await;
            match result {
                Ok(server_script) => {
                    self.update_local_script(db, &server_script).await?;
                }
                Err(e) => {
                    self.mark_sync_error(db, "scripts".to_string(), script_id.clone(), e.to_string()).await?;
                }
            }
        }

        Ok(())
    }

    async fn push_script(&self, script: Script) -> Result<Script, Box<dyn std::error::Error + Send + Sync>> {
        let url = format!("{}/api/scripts/{}", self.api_base_url, script.id);
        let mut req = self.client.put(&url).json(&script);
        if let Some(key) = &self.api_key {
            req = req.bearer_auth(key);
        }
        let resp = req.send().await?;
        if resp.status().is_success() {
            Ok(resp.json().await?)
        } else {
            Err(format!("API error: {}", resp.status()).into())
        }
    }

    async fn pull_remote_changes(&mut self, db: &State<'_, Db>) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
        let last_sync = self.last_sync.unwrap_or_else(|| Utc::now() - chrono::Duration::days(30));

        let url = format!("{}/api/scripts/sync?since={}", self.api_base_url, last_sync.to_rfc3339());
        let mut req = self.client.get(&url);
        if let Some(key) = &self.api_key {
            req = req.bearer_auth(key);
        }
        let resp = req.send().await?;
        if !resp.status().is_success() {
            return Err(format!("API error: {}", resp.status()).into());
        }

        let remote_scripts: Vec<Script> = resp.json().await?;
        for script in remote_scripts {
            self.merge_script(db, script).await?;
        }

        Ok(())
    }

    async fn merge_script(&self, db: &State<'_, Db>, remote: Script) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
        let db = db.clone();
        let id = remote.id.to_string();
        let user_id = remote.user_id.to_string();
        let title = remote.title.clone();
        let logline = remote.logline.clone();
        let genre = remote.genre.clone();
        let format = remote.format.clone();
        let content = remote.content.clone();
        let page_count = remote.page_count.to_string();
        let status = remote.status.clone();
        let is_public = remote.is_public.to_string();
        let settings = remote.settings.to_string();
        let created_at = remote.created_at.to_rfc3339();
        let updated_at = remote.updated_at.to_rfc3339();
        let synced_at = remote.synced_at.map(|d| d.to_rfc3339()).unwrap_or_default();
        let sync_status = serde_json::to_string(&remote.sync_status).unwrap();
        let version = remote.version.to_string();

        let id_for_query = id.clone();
        let local: Option<Script> = db.with_conn(move |conn| {
            match conn.query_row("SELECT * FROM scripts WHERE id = ?1", [id_for_query], |row| {
                Ok(Script {
                    id: row.get::<_, String>("id")?.parse().unwrap(),
                    user_id: row.get::<_, String>("user_id")?.parse().unwrap(),
                    title: row.get("title")?,
                    logline: row.get::<_, Option<String>>("logline")?,
                    genre: row.get::<_, Option<String>>("genre")?,
                    format: row.get("format")?,
                    content: row.get("content")?,
                    page_count: row.get::<_, i32>("page_count")?,
                    status: row.get("status")?,
                    is_public: row.get::<_, i32>("is_public")? != 0,
                    settings: serde_json::from_str(&row.get::<_, String>("settings")?).unwrap(),
                    created_at: row.get::<_, String>("created_at")?.parse().unwrap(),
                    updated_at: row.get::<_, String>("updated_at")?.parse().unwrap(),
                    synced_at: row.get::<_, Option<String>>("synced_at")?.map(|s| s.parse().unwrap()),
                    sync_status: serde_json::from_str(&row.get::<_, String>("sync_status")?).unwrap(),
                    version: row.get::<_, i32>("version")?,
                })
            }) {
                Ok(script) => Ok(Some(script)),
                Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
                Err(e) => Err(e),
            }
        }).await?;

        match local {
            Some(local_script) => {
                if local_script.version >= remote.version && local_script.sync_status == SyncStatus::Synced {
                    return Ok(());
                }
                if local_script.updated_at > remote.updated_at && local_script.sync_status == SyncStatus::Pending {
                    return Ok(());
                }

                let db2 = db.clone();
                let id_for_update = id.clone();
                db2.with_conn(move |conn| {
                    conn.execute(
                        "UPDATE scripts SET title = ?1, logline = ?2, genre = ?3, format = ?4, content = ?5, 
                         page_count = ?6, status = ?7, is_public = ?8, settings = ?9, updated_at = ?10, 
                         synced_at = ?11, sync_status = ?12, version = ?13 WHERE id = ?14",
                        params![
                            title, logline, genre, format, content,
                            page_count, status, is_public,
                            settings, updated_at,
                            synced_at, sync_status, version, id_for_update
                        ]
                    )
                }).await?;
            }
            None => {
                let db3 = db.clone();
                db3.with_conn(move |conn| {
                    conn.execute(
                        "INSERT INTO scripts (id, user_id, title, logline, genre, format, content, page_count, 
                         status, is_public, settings, created_at, updated_at, synced_at, sync_status, version)
                         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)",
                        params![
                            id, user_id, title, logline, genre, format, content, page_count,
                            status, is_public, settings, created_at, updated_at,
                            synced_at, sync_status, version
                        ]
                    )
                }).await?;
            }
        }
        Ok(())
    }

    async fn resolve_conflicts(&self, db: &State<'_, Db>) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
        let db = db.clone();
        let conflicts: Vec<Script> = db.with_conn(|conn| {
            let mut stmt = conn.prepare("SELECT * FROM scripts WHERE sync_status = 'conflict'")?;
            let conflicts: Vec<Script> = stmt.query_map([], |row| {
                Ok(Script {
                    id: row.get::<_, String>("id")?.parse().unwrap(),
                    user_id: row.get::<_, String>("user_id")?.parse().unwrap(),
                    title: row.get("title")?,
                    logline: row.get::<_, Option<String>>("logline")?,
                    genre: row.get::<_, Option<String>>("genre")?,
                    format: row.get("format")?,
                    content: row.get("content")?,
                    page_count: row.get::<_, i32>("page_count")?,
                    status: row.get("status")?,
                    is_public: row.get::<_, i32>("is_public")? != 0,
                    settings: serde_json::from_str(&row.get::<_, String>("settings")?).unwrap(),
                    created_at: row.get::<_, String>("created_at")?.parse().unwrap(),
                    updated_at: row.get::<_, String>("updated_at")?.parse().unwrap(),
                    synced_at: row.get::<_, Option<String>>("synced_at")?.map(|s| s.parse().unwrap()),
                    sync_status: serde_json::from_str(&row.get::<_, String>("sync_status")?).unwrap(),
                    version: row.get::<_, i32>("version")?,
                })
            })?.collect::<rusqlite::Result<Vec<_>>>()?;
            Ok(conflicts)
        }).await?;

        for script in conflicts {
            tracing::warn!("Conflict detected for script: {}", script.id);
        }
        Ok(())
    }

    async fn update_local_script(&self, db: &State<'_, Db>, script: &Script) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
        let db = db.clone();
        let synced_at = Utc::now().to_rfc3339();
        let sync_status = serde_json::to_string(&SyncStatus::Synced).unwrap();
        let version = script.version.to_string();
        let id = script.id.to_string();

        db.with_conn(move |conn| {
            conn.execute(
                "UPDATE scripts SET synced_at = ?1, sync_status = ?2, version = ?3 WHERE id = ?4",
                params![synced_at, sync_status, version, id]
            )
        }).await?;
        Ok(())
    }

    async fn mark_sync_error(&self, db: &State<'_, Db>, table: String, id: String, _error: String) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
        let db = db.clone();
        let sync_status = serde_json::to_string(&SyncStatus::Error).unwrap();
        let updated_at = Utc::now().to_rfc3339();

        db.with_conn(move |conn| {
            conn.execute(
                &format!("UPDATE {} SET sync_status = ?1, updated_at = ?2 WHERE id = ?3", table),
                params![sync_status, updated_at, id]
            )
        }).await?;
        Ok(())
    }
}

impl Default for SyncEngine {
    fn default() -> Self {
        Self::new()
    }
}
