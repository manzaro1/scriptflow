use std::sync::{Arc, Mutex};
use rusqlite::Connection;
use tauri::{AppHandle, Manager};

pub struct Db {
    inner: Arc<Mutex<Connection>>,
}

impl Db {
    pub fn new(app: &AppHandle) -> Result<Self, String> {
        let path = app.path().app_config_dir().map_err(|e| e.to_string())?;
        std::fs::create_dir_all(&path).map_err(|e| e.to_string())?;
        let db_path = path.join("scriptflow.db");
        let conn = Connection::open(&db_path).map_err(|e| e.to_string())?;
        Ok(Self {
            inner: Arc::new(Mutex::new(conn)),
        })
    }

    pub async fn with_conn<F, R>(&self, f: F) -> Result<R, String>
    where
        F: FnOnce(&Connection) -> rusqlite::Result<R> + Send + 'static,
        R: Send + 'static,
    {
        let inner = self.inner.clone();
        tokio::task::spawn_blocking(move || {
            let conn = inner.lock().unwrap();
            f(&conn)
        }).await
        .map_err(|e| e.to_string())?
        .map_err(|e| e.to_string())
    }
}
