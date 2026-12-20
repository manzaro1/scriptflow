import { Database } from 'bun:sqlite';
import { z } from 'zod';

const DB_PATH = process.env.DB_PATH || './scriptflow.db';

export const db = new Database(DB_PATH);

// Enable WAL mode for better performance
db.run("PRAGMA journal_mode = WAL");

// Initialize tables
export function initDb() {
  // Users table
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Scripts table
  db.run(`
    CREATE TABLE IF NOT EXISTS scripts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      author TEXT,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      status TEXT NOT NULL DEFAULT 'Draft',
      genre TEXT,
      tags TEXT DEFAULT '[]',
      template_id TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Migrate older DBs missing status/genre/tags/template_id columns
  const scriptCols = db.query("PRAGMA table_info(scripts)").all() as any[];
  if (!scriptCols.some(c => c.name === 'status')) {
    db.run("ALTER TABLE scripts ADD COLUMN status TEXT NOT NULL DEFAULT 'Draft'");
  }
  if (!scriptCols.some(c => c.name === 'genre')) {
    db.run('ALTER TABLE scripts ADD COLUMN genre TEXT');
  }
  if (!scriptCols.some(c => c.name === 'tags')) {
    db.run("ALTER TABLE scripts ADD COLUMN tags TEXT DEFAULT '[]'");
  }
  if (!scriptCols.some(c => c.name === 'template_id')) {
    db.run('ALTER TABLE scripts ADD COLUMN template_id TEXT');
  }

  // Collaborators table — supports invite-by-email (user_id may be NULL for pending invites)
  db.run(`
    CREATE TABLE IF NOT EXISTS script_collaborators (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      script_id TEXT NOT NULL,
      user_id TEXT,
      email TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'viewer',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (script_id) REFERENCES scripts(id) ON DELETE CASCADE,
      UNIQUE(script_id, email)
    )
  `);

  // Character profiles — per-script character bibles
  db.run(`
    CREATE TABLE IF NOT EXISTS characters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      script_id TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT,
      age TEXT,
      nationality TEXT,
      skin_tone TEXT,
      motivation TEXT,
      setting TEXT,
      backstory TEXT,
      personality TEXT,
      physical_description TEXT,
      actor_comparison TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (script_id) REFERENCES scripts(id) ON DELETE CASCADE,
      UNIQUE(script_id, name)
    )
  `);
  db.run(`CREATE INDEX IF NOT EXISTS idx_characters_script ON characters(script_id)`);

  // Sessions table for JWT tokens  db.run(`CREATE INDEX IF NOT EXISTS idx_characters_script ON characters(script_id)`);

  db.run(`
    CREATE TABLE IF NOT EXISTS call_sheets (
      script_id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      schedule TEXT NOT NULL DEFAULT '[]',
      cast_calls TEXT NOT NULL DEFAULT '[]',
      weather TEXT NOT NULL DEFAULT '{}',
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (script_id) REFERENCES scripts(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'system',
      is_read INTEGER NOT NULL DEFAULT 0,
      link TEXT,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);
  db.run(`CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON notifications(user_id, created_at DESC)`);

  // Sessions table for JWT tokens
  db.run(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at DATETIME NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Telegram links - connects Telegram accounts to ScriptFlow users
  db.run(`
    CREATE TABLE IF NOT EXISTS telegram_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      telegram_id TEXT UNIQUE NOT NULL,
      user_id TEXT NOT NULL,
      username TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Telegram sessions - active character chat sessions
  db.run(`
    CREATE TABLE IF NOT EXISTS telegram_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      telegram_id TEXT UNIQUE NOT NULL,
      character_name TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Telegram conversations - chat history for character sessions
  db.run(`
    CREATE TABLE IF NOT EXISTS telegram_conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      telegram_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Telegram brainstorm - independent brainstorming sessions
  db.run(`
    CREATE TABLE IF NOT EXISTS telegram_brainstorm (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      telegram_id TEXT UNIQUE NOT NULL,
      topic TEXT,
      ideas TEXT DEFAULT '[]',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Telegram active script - currently selected script
  db.run(`
    CREATE TABLE IF NOT EXISTS telegram_active_script (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      telegram_id TEXT UNIQUE NOT NULL,
      script_id TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Telegram multi-characters - multiple characters in conversation
  db.run(`
    CREATE TABLE IF NOT EXISTS telegram_multi_characters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      telegram_id TEXT NOT NULL,
      character_name TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(telegram_id, character_name)
    )
  `);

  // User subscriptions - tier management
  db.run(`
    CREATE TABLE IF NOT EXISTS user_subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT UNIQUE NOT NULL,
      tier TEXT NOT NULL DEFAULT 'free',
      status TEXT NOT NULL DEFAULT 'active',
      started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      expires_at DATETIME,
      cancelled_at DATETIME,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // AI usage tracking - monthly limits for free tier
  db.run(`
    CREATE TABLE IF NOT EXISTS ai_usage (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      month_year TEXT NOT NULL,
      scene_generations INTEGER DEFAULT 0,
      ai_suggestions INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(user_id, month_year)
    )
  `);

  // Telegram daily usage - message limits for free tier
  db.run(`
    CREATE TABLE IF NOT EXISTS telegram_daily_usage (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      telegram_id TEXT NOT NULL,
      usage_date TEXT NOT NULL,
      chat_messages INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(telegram_id, usage_date)
    )
  `);

  // Payment history - PayChangu transactions
  db.run(`
    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      amount REAL NOT NULL,
      currency TEXT DEFAULT 'MWK',
      tier TEXT NOT NULL,
      duration_months INTEGER DEFAULT 1,
      status TEXT DEFAULT 'pending',
      paychangu_ref TEXT,
      paychangu_trans_id TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      completed_at DATETIME,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Script backups - for premium users
  db.run(`
    CREATE TABLE IF NOT EXISTS script_backups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      script_id TEXT NOT NULL,
      content TEXT NOT NULL,
      backup_type TEXT DEFAULT 'weekly',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (script_id) REFERENCES scripts(id) ON DELETE CASCADE
    )
  `);

  // Activity log - AI actions and events for the dashboard activity feed
  db.run(`
    CREATE TABLE IF NOT EXISTS activity_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      script_id TEXT,
      type TEXT NOT NULL,
      detail TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (script_id) REFERENCES scripts(id) ON DELETE CASCADE
    )
  `);
  db.run(`CREATE INDEX IF NOT EXISTS idx_activity_user ON activity_log(user_id, created_at)`);

  // Storyboards - AI-generated production blueprints
  db.run(`
    CREATE TABLE IF NOT EXISTS storyboards (
      id TEXT PRIMARY KEY,
      script_id TEXT NOT NULL,
      user_id TEXT,
      data TEXT NOT NULL,
      aspect_ratio TEXT DEFAULT '2.39:1',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (script_id) REFERENCES scripts(id) ON DELETE CASCADE
    )
  `);

  // Migrate legacy storyboards schema (INTEGER autoincrement id / missing columns)
  const sbCols = db.query('PRAGMA table_info(storyboards)').all() as { name: string; type: string }[];
  const sbIdType = (sbCols.find((col) => col.name === 'id')?.type || '').toUpperCase();
  if (sbIdType.includes('INTEGER')) {
    db.run(`ALTER TABLE storyboards RENAME TO storyboards_legacy`);
    db.run(`
      CREATE TABLE storyboards (
        id TEXT PRIMARY KEY,
        script_id TEXT NOT NULL,
        user_id TEXT,
        data TEXT NOT NULL,
        aspect_ratio TEXT DEFAULT '2.39:1',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (script_id) REFERENCES scripts(id) ON DELETE CASCADE
      )
    `);
    db.run(`
      INSERT INTO storyboards (id, script_id, user_id, data, aspect_ratio, created_at)
      SELECT CAST(id AS TEXT), script_id, NULL, data, '2.39:1', created_at FROM storyboards_legacy
    `);
    db.run('DROP TABLE storyboards_legacy');
  } else {
    const sbNames = sbCols.map((col) => col.name);
    if (!sbNames.includes('user_id')) db.run(`ALTER TABLE storyboards ADD COLUMN user_id TEXT`);
    if (!sbNames.includes('aspect_ratio')) db.run(`ALTER TABLE storyboards ADD COLUMN aspect_ratio TEXT DEFAULT '2.39:1'`);
  }

  // Password reset tokens
  db.run(`
    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      token TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      expires_at DATETIME NOT NULL,
      used_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // AI provider settings - user's preferred AI provider
  db.run(`
    CREATE TABLE IF NOT EXISTS ai_provider_settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT UNIQUE NOT NULL,
      provider TEXT NOT NULL DEFAULT 'nvidia',
      model TEXT NOT NULL DEFAULT 'qwen/qwen3-235b-a22b',
      api_key TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // ---- Acquisition tracking (signup attribution + funnel) ----

  // Attribution columns on the user row: denormalised first-touch snapshot.
  const userCols = db.query('PRAGMA table_info(users)').all() as { name: string }[];
  const userColNames = new Set(userCols.map((c) => c.name));
  const addUserColumn = (name: string, ddl: string) => {
    if (!userColNames.has(name)) {
      db.run(`ALTER TABLE users ADD COLUMN ${ddl}`);
      userColNames.add(name);
    }
  };
  addUserColumn('signup_source', "signup_source TEXT NOT NULL DEFAULT ''");
  addUserColumn('utm_source', "utm_source TEXT NOT NULL DEFAULT ''");
  addUserColumn('utm_medium', "utm_medium TEXT NOT NULL DEFAULT ''");
  addUserColumn('utm_campaign', "utm_campaign TEXT NOT NULL DEFAULT ''");
  addUserColumn('referrer', "referrer TEXT NOT NULL DEFAULT ''");
  addUserColumn('first_touch_at', 'first_touch_at DATETIME');
  addUserColumn('first_touch_path', "first_touch_path TEXT NOT NULL DEFAULT ''");
  addUserColumn('is_test_account', 'is_test_account INTEGER NOT NULL DEFAULT 0');
  addUserColumn('last_seen_at', 'last_seen_at DATETIME');
  addUserColumn('last_login_at', 'last_login_at DATETIME');
  addUserColumn('is_admin', 'is_admin INTEGER NOT NULL DEFAULT 0');

  // Per-user touch history.
  db.run(`
    CREATE TABLE IF NOT EXISTS signup_attributions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      touch_type TEXT NOT NULL DEFAULT 'signup',
      source TEXT NOT NULL DEFAULT '',
      utm_source TEXT NOT NULL DEFAULT '',
      utm_medium TEXT NOT NULL DEFAULT '',
      utm_campaign TEXT NOT NULL DEFAULT '',
      utm_content TEXT NOT NULL DEFAULT '',
      utm_term TEXT NOT NULL DEFAULT '',
      referrer TEXT NOT NULL DEFAULT '',
      landing_path TEXT NOT NULL DEFAULT '',
      visitor_id TEXT NOT NULL DEFAULT '',
      is_first_touch INTEGER NOT NULL DEFAULT 0,
      first_touch_at DATETIME,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);
  db.run(`CREATE INDEX IF NOT EXISTS idx_signup_attr_user ON signup_attributions(user_id, created_at)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_signup_attr_source ON signup_attributions(source)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_signup_attr_visitor ON signup_attributions(visitor_id)`);

  // Anonymous funnel events (impression / click / signup / activation).
  db.run(`
    CREATE TABLE IF NOT EXISTS acquisition_events (
      id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      visitor_id TEXT NOT NULL DEFAULT '',
      user_id TEXT,
      source TEXT NOT NULL DEFAULT '',
      utm_source TEXT NOT NULL DEFAULT '',
      utm_medium TEXT NOT NULL DEFAULT '',
      utm_campaign TEXT NOT NULL DEFAULT '',
      referrer TEXT NOT NULL DEFAULT '',
      landing_path TEXT NOT NULL DEFAULT '',
      metadata TEXT NOT NULL DEFAULT '',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  db.run(`CREATE INDEX IF NOT EXISTS idx_acq_events_type ON acquisition_events(event_type, created_at)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_acq_events_visitor ON acquisition_events(visitor_id)`);

  // Landing-page lead capture.
  db.run(`
    CREATE TABLE IF NOT EXISTS waitlist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT '',
      utm_source TEXT NOT NULL DEFAULT '',
      utm_medium TEXT NOT NULL DEFAULT '',
      utm_campaign TEXT NOT NULL DEFAULT '',
      referrer TEXT NOT NULL DEFAULT '',
      landing_path TEXT NOT NULL DEFAULT '',
      converted_user_id TEXT,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Site analytics (referenced by src/analytics.ts).
  db.run(`
    CREATE TABLE IF NOT EXISTS analytics_events (
      id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      page_url TEXT NOT NULL DEFAULT '',
      page_title TEXT NOT NULL DEFAULT '',
      referrer TEXT NOT NULL DEFAULT '',
      user_agent TEXT NOT NULL DEFAULT '',
      device_type TEXT NOT NULL DEFAULT 'Desktop',
      browser TEXT NOT NULL DEFAULT 'Unknown',
      os TEXT NOT NULL DEFAULT 'Unknown',
      session_id TEXT NOT NULL DEFAULT '',
      visitor_id TEXT NOT NULL DEFAULT '',
      user_id TEXT,
      metadata TEXT,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  db.run(`CREATE INDEX IF NOT EXISTS idx_analytics_events_type ON analytics_events(event_type, created_at)`);

  db.run(`
    CREATE TABLE IF NOT EXISTS analytics_sessions (
      id TEXT PRIMARY KEY,
      visitor_id TEXT NOT NULL,
      device_type TEXT NOT NULL DEFAULT 'Desktop',
      browser TEXT NOT NULL DEFAULT 'Unknown',
      os TEXT NOT NULL DEFAULT 'Unknown',
      country TEXT NOT NULL DEFAULT 'Unknown',
      first_visit DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      last_visit DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      page_views INTEGER NOT NULL DEFAULT 1
    )
  `);
  db.run(`CREATE UNIQUE INDEX IF NOT EXISTS idx_analytics_sessions_visitor ON analytics_sessions(visitor_id)`);

  console.log('Database initialized');
}

// Schemas
export const UserSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  password_hash: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const ScriptSchema = z.object({
  id: z.string(),
  user_id: z.string(),
  title: z.string(),
  author: z.string().optional(),
  content: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
  status: z.string().optional(),
  genre: z.string().optional(),
  tags: z.string().optional(),
  template_id: z.string().optional(),
});

export const CollaboratorSchema = z.object({
  id: z.number(),
  script_id: z.string(),
  user_id: z.string(),
  role: z.enum(['editor', 'viewer']),
  created_at: z.string(),
});

export type User = z.infer<typeof UserSchema>;
export type Script = z.infer<typeof ScriptSchema>;
export type Collaborator = z.infer<typeof CollaboratorSchema>;
