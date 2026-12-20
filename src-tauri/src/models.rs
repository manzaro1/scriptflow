use serde::{Deserialize, Serialize};
use uuid::Uuid;
use chrono::{DateTime, Utc};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Script {
    pub id: Uuid,
    pub user_id: Uuid,
    pub title: String,
    pub logline: Option<String>,
    pub genre: Option<String>,
    pub format: String,
    pub content: String,
    pub page_count: i32,
    pub status: String,
    pub is_public: bool,
    pub settings: serde_json::Value,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub synced_at: Option<DateTime<Utc>>,
    pub sync_status: SyncStatus,
    pub version: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Scene {
    pub id: Uuid,
    pub script_id: Uuid,
    pub scene_number: i32,
    pub heading: String,
    pub location: String,
    pub time_of_day: String,
    pub content: String,
    pub page_start: Option<i32>,
    pub page_end: Option<i32>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub synced_at: Option<DateTime<Utc>>,
    pub sync_status: SyncStatus,
    pub version: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Character {
    pub id: Uuid,
    pub script_id: Uuid,
    pub name: String,
    pub description: Option<String>,
    pub personality: Option<String>,
    pub backstory: Option<String>,
    pub voice_notes: Option<String>,
    pub is_main: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub synced_at: Option<DateTime<Utc>>,
    pub sync_status: SyncStatus,
    pub version: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct User {
    pub id: Uuid,
    pub email: String,
    pub name: Option<String>,
    pub avatar_url: Option<String>,
    pub plan: String,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub last_synced_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum SyncStatus {
    Synced,
    Pending,
    Conflict,
    Error,
}

impl Default for SyncStatus {
    fn default() -> Self {
        SyncStatus::Pending
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SyncStatusResponse {
    pub last_sync: Option<DateTime<Utc>>,
    pub pending_count: i64,
    pub conflict_count: i64,
    pub error_count: i64,
    pub is_online: bool,
    pub is_syncing: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateScriptRequest {
    pub title: String,
    pub logline: Option<String>,
    pub genre: Option<String>,
    pub format: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateScriptRequest {
    pub title: Option<String>,
    pub logline: Option<String>,
    pub genre: Option<String>,
    pub content: Option<String>,
    pub status: Option<String>,
    pub settings: Option<serde_json::Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateSceneRequest {
    pub script_id: Uuid,
    pub scene_number: i32,
    pub heading: String,
    pub location: String,
    pub time_of_day: String,
    pub content: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateSceneRequest {
    pub heading: Option<String>,
    pub location: Option<String>,
    pub time_of_day: Option<String>,
    pub content: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateCharacterRequest {
    pub script_id: Uuid,
    pub name: String,
    pub description: Option<String>,
    pub personality: Option<String>,
    pub backstory: Option<String>,
    pub voice_notes: Option<String>,
    pub is_main: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateCharacterRequest {
    pub name: Option<String>,
    pub description: Option<String>,
    pub personality: Option<String>,
    pub backstory: Option<String>,
    pub voice_notes: Option<String>,
    pub is_main: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportScriptRequest {
    pub script_id: Uuid,
    pub format: ExportFormat,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ExportFormat {
    Fountain,
    Pdf,
    Json,
    Fdx,
}