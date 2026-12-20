-- Migration 002: Add sync-related columns and tables
ALTER TABLE scripts ADD COLUMN IF NOT EXISTS last_modified_by TEXT;
ALTER TABLE scenes ADD COLUMN IF NOT EXISTS last_modified_by TEXT;
ALTER TABLE characters ADD COLUMN IF NOT EXISTS last_modified_by TEXT;

CREATE TABLE IF NOT EXISTS sync_log (
    id TEXT PRIMARY KEY,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    operation TEXT NOT NULL,
    status TEXT NOT NULL,
    error_message TEXT,
    created_at TEXT NOT NULL,
    completed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_sync_log_entity ON sync_log(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_sync_log_status ON sync_log(status);