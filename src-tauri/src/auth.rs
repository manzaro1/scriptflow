use tauri::{AppHandle, Manager, State, command};
use tauri_plugin_store::StoreExt;
use serde::{Deserialize, Serialize};
use std::sync::Arc;

const AUTH_STORE: &str = "auth.dat";
const TOKEN_KEY: &str = "auth_token";
const USER_KEY: &str = "auth_user";
const API_KEY: &str = "api_key";

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuthUser {
    pub id: String,
    pub email: String,
    pub name: Option<String>,
    pub avatar_url: Option<String>,
    pub plan: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LoginRequest {
    pub email: String,
    pub password: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RegisterRequest {
    pub email: String,
    pub password: String,
    pub name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuthResponse {
    pub token: String,
    pub user: AuthUser,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ApiKeyRequest {
    pub key: String,
}

pub struct AuthState {
    _placeholder: (),
}

impl AuthState {
    pub fn new() -> Self {
        Self { _placeholder: () }
    }

    async fn get_store(&self, app: &AppHandle) -> Result<Arc<tauri_plugin_store::Store<tauri::Wry>>, String> {
        app.store(AUTH_STORE).map_err(|e| e.to_string())
    }

    async fn save_token(&self, app: &AppHandle, token: &str) -> Result<(), String> {
        let mut store = self.get_store(app).await?;
        Arc::get_mut(&mut store).unwrap().set(TOKEN_KEY, serde_json::json!(token));
        store.save().map_err(|e| e.to_string())?;
        Ok(())
    }

    async fn get_token(&self, app: &AppHandle) -> Result<Option<String>, String> {
        let store = self.get_store(app).await?;
        Ok(store.get(TOKEN_KEY).and_then(|v| v.as_str().map(|s| s.to_string())))
    }

    async fn save_user(&self, app: &AppHandle, user: &AuthUser) -> Result<(), String> {
        let mut store = self.get_store(app).await?;
        Arc::get_mut(&mut store).unwrap().set(USER_KEY, serde_json::to_value(user).map_err(|e| e.to_string())?);
        store.save().map_err(|e| e.to_string())?;
        Ok(())
    }

    async fn get_user(&self, app: &AppHandle) -> Result<Option<AuthUser>, String> {
        let store = self.get_store(app).await?;
        Ok(store.get(USER_KEY).and_then(|v| serde_json::from_value(v.clone()).ok()))
    }

    async fn save_api_key(&self, app: &AppHandle, key: &str) -> Result<(), String> {
        let mut store = self.get_store(app).await?;
        Arc::get_mut(&mut store).unwrap().set(API_KEY, serde_json::json!(key));
        store.save().map_err(|e| e.to_string())?;
        Ok(())
    }

    pub async fn get_api_key(&self, app: &AppHandle) -> Result<Option<String>, String> {
        let store = self.get_store(app).await?;
        Ok(store.get(API_KEY).and_then(|v| v.as_str().map(|s| s.to_string())))
    }

    async fn clear_auth(&self, app: &AppHandle) -> Result<(), String> {
        let mut store = self.get_store(app).await?;
        Arc::get_mut(&mut store).unwrap().delete(TOKEN_KEY);
        Arc::get_mut(&mut store).unwrap().delete(USER_KEY);
        store.save().map_err(|e| e.to_string())?;
        Ok(())
    }
}

#[command]
pub async fn login(app: AppHandle, state: State<'_, AuthState>, request: LoginRequest) -> Result<AuthResponse, String> {
    let api_url = std::env::var("SCRIPTFLOW_API_URL")
        .unwrap_or_else(|_| "https://www.skriptflo.com".to_string());

    let client = reqwest::Client::new();
    let resp = client
        .post(&format!("{}/api/auth/login", api_url))
        .json(&request)
        .send()
        .await
        .map_err(|e| format!("Network error: {}", e))?;

    if !resp.status().is_success() {
        let error = resp.text().await.unwrap_or_else(|_| "Login failed".to_string());
        return Err(error);
    }

    let auth_response: AuthResponse = resp.json().await.map_err(|e| e.to_string())?;

    state.save_token(&app, &auth_response.token).await?;
    state.save_user(&app, &auth_response.user).await?;

    Ok(auth_response)
}

#[command]
pub async fn register(app: AppHandle, state: State<'_, AuthState>, request: RegisterRequest) -> Result<AuthResponse, String> {
    let api_url = std::env::var("SCRIPTFLOW_API_URL")
        .unwrap_or_else(|_| "https://www.skriptflo.com".to_string());

    let client = reqwest::Client::new();
    let resp = client
        .post(&format!("{}/api/auth/register", api_url))
        .json(&request)
        .send()
        .await
        .map_err(|e| format!("Network error: {}", e))?;

    if !resp.status().is_success() {
        let error = resp.text().await.unwrap_or_else(|_| "Registration failed".to_string());
        return Err(error);
    }

    let auth_response: AuthResponse = resp.json().await.map_err(|e| e.to_string())?;

    state.save_token(&app, &auth_response.token).await?;
    state.save_user(&app, &auth_response.user).await?;

    Ok(auth_response)
}

#[command]
pub async fn logout(app: AppHandle, state: State<'_, AuthState>) -> Result<(), String> {
    state.clear_auth(&app).await
}

#[command]
pub async fn get_stored_auth(app: AppHandle, state: State<'_, AuthState>) -> Result<Option<AuthResponse>, String> {
    let token = state.get_token(&app).await?;
    let user = state.get_user(&app).await?;

    match (token, user) {
        (Some(token), Some(user)) => Ok(Some(AuthResponse { token, user })),
        _ => Ok(None),
    }
}

#[command]
pub async fn set_api_key(app: AppHandle, state: State<'_, AuthState>, request: ApiKeyRequest) -> Result<(), String> {
    state.save_api_key(&app, &request.key).await
}

#[command]
pub async fn get_api_key(app: AppHandle, state: State<'_, AuthState>) -> Result<Option<String>, String> {
    state.get_api_key(&app).await
}

#[command]
pub async fn validate_token(app: AppHandle, state: State<'_, AuthState>) -> Result<bool, String> {
    let token = state.get_token(&app).await?;
    let Some(token) = token else {
        return Ok(false);
    };

    let api_url = std::env::var("SCRIPTFLOW_API_URL")
        .unwrap_or_else(|_| "https://www.skriptflo.com".to_string());

    let client = reqwest::Client::new();
    let resp = client
        .get(&format!("{}/api/auth/me", api_url))
        .bearer_auth(&token)
        .send()
        .await
        .map_err(|e| format!("Network error: {}", e))?;

    Ok(resp.status().is_success())
}