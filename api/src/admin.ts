import { db } from './db';

export function isAdmin(userId: string): boolean {
  const stmt = db.query('SELECT is_admin FROM users WHERE id = ?');
  const user = stmt.get(userId) as any;
  return user?.is_admin === 1;
}

export function getAllUsers() {
  const stmt = db.query(`
    SELECT
      u.id,
      u.email,
      u.created_at,
      u.updated_at,
      u.is_admin,
      u.last_seen_at,
      u.last_login_at,
      u.signup_source,
      u.utm_source,
      u.utm_campaign,
      COALESCE(s.plan_id, 'free') as plan_id,
      COALESCE(s.status, 'active') as subscription_status,
      COALESCE(s.billing_cycle, 'monthly') as billing_cycle,
      s.current_period_end,
      (SELECT COUNT(*) FROM scripts sc WHERE sc.user_id = u.id) as scripts_count,
      (SELECT COUNT(*) FROM sessions se WHERE se.user_id = u.id AND se.expires_at > CURRENT_TIMESTAMP) as active_sessions
    FROM users u
    LEFT JOIN subscriptions s ON s.user_id = u.id
    ORDER BY COALESCE(u.last_seen_at, u.last_login_at, u.created_at) DESC
  `);
  return stmt.all();
}

export function getAllScripts() {
  const stmt = db.query(`
    SELECT s.id, s.title, s.author, s.user_id, s.genre, s.status, s.created_at, s.updated_at, u.email as owner_email
    FROM scripts s
    LEFT JOIN users u ON s.user_id = u.id
    ORDER BY s.updated_at DESC
  `);
  return stmt.all();
}

const toDay = (v?: string | null): string => (v ? String(v).slice(0, 10) : '');

export function getStats() {
  const usersStmt = db.query('SELECT COUNT(*) as count FROM users');
  const scriptsStmt = db.query('SELECT COUNT(*) as count FROM scripts');
  const collabStmt = db.query('SELECT COUNT(*) as count FROM script_collaborators');
  const waitlistStmt = db.query('SELECT COUNT(*) as count FROM waitlist');
  const waitlistInvitedStmt = db.query('SELECT COUNT(*) as count FROM waitlist WHERE invited = 1');
  const active7dStmt = db.query("SELECT COUNT(*) as count FROM users WHERE last_seen_at >= datetime('now', '-7 days')");
  const paidStmt = db.query("SELECT COUNT(*) as count FROM subscriptions WHERE plan_id != 'free' AND status = 'active'");

  const newUsers7d = db.query("SELECT COUNT(*) as count FROM users WHERE created_at >= datetime('now', '-7 days')").get() as any;
  const newUsers30d = db.query("SELECT COUNT(*) as count FROM users WHERE created_at >= datetime('now', '-30 days')").get() as any;
  const newScripts7d = db.query("SELECT COUNT(*) as count FROM scripts WHERE created_at >= datetime('now', '-7 days')").get() as any;
  const waitlistConverted = db.query(
    "SELECT COUNT(*) as count FROM waitlist WHERE converted_user_id IS NOT NULL OR id IN (SELECT w.id FROM waitlist w JOIN users u ON lower(u.email)=lower(w.email))"
  ).get() as any;

  // 14-day signup trend (newest last)
  const trendRows = db.query(
    "SELECT substr(created_at,1,10) AS day, COUNT(*) as count FROM users WHERE created_at >= datetime('now', '-14 days') GROUP BY day"
  ).all() as any[];
  const byDay = new Map(trendRows.map((r) => [r.day, r.count]));
  const signupTrend: { day: string; count: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - i);
    const key = toDay(d.toISOString());
    signupTrend.push({ day: key, count: byDay.get(key) || 0 });
  }

  // Top owners by script count
  const topOwners = db.query(
    `SELECT u.email, u.id, COUNT(s.id) as scripts
     FROM users u JOIN scripts s ON s.user_id = u.id
     GROUP BY u.id ORDER BY scripts DESC LIMIT 5`
  ).all() as any[];

  // Plan distribution
  const plans = db.query(
    "SELECT COALESCE(plan_id,'free') as plan, COUNT(*) as count FROM subscriptions GROUP BY plan"
  ).all() as any[];

  // Recent activity feed
  const recentActivity = db.query(
    `SELECT a.id, a.type, a.detail, a.created_at, u.email
     FROM activity_log a LEFT JOIN users u ON u.id = a.user_id
     ORDER BY a.created_at DESC LIMIT 10`
  ).all() as any[];

  return {
    users: usersStmt.get() as any,
    scripts: scriptsStmt.get() as any,
    collaborations: collabStmt.get() as any,
    waitlist: waitlistStmt.get() as any,
    waitlistInvited: waitlistInvitedStmt.get() as any,
    waitlistPending: { count: Number((waitlistStmt.get() as any)?.count || 0) - Number((waitlistInvitedStmt.get() as any)?.count || 0) },
    waitlistConverted: { count: Number(waitlistConverted?.count || 0) },
    active7d: active7dStmt.get() as any,
    paid: paidStmt.get() as any,
    newUsers7d: newUsers7d || { count: 0 },
    newUsers30d: newUsers30d || { count: 0 },
    newScripts7d: newScripts7d || { count: 0 },
    signupTrend,
    topOwners,
    plans,
    recentActivity,
  };
}

export function getWaitlist() {
  // Remove entries whose email now has an account — they've joined, no longer waitlisted.
  db.query(`
    DELETE FROM waitlist
    WHERE lower(email) IN (SELECT lower(email) FROM users)
  AND (converted_user_id IS NULL)
`).run();
  return db.query(`
    SELECT w.id, w.email, w.name, w.source, w.utm_source, w.utm_campaign, w.created_at, w.invited, w.converted_user_id,
           u.id as registered_user_id, u.created_at as registered_at, u.last_seen_at
    FROM waitlist w
    LEFT JOIN users u ON lower(u.email) = lower(w.email)
    ORDER BY w.created_at DESC
  `).all();
}

export function addWaitlistEntry(email: string, name = '', source = 'manual_admin') {
  const normalized = email.trim().toLowerCase();
  if (!normalized) throw new Error('Email required');
  const existingUser = db.query('SELECT id FROM users WHERE lower(email)=?').get(normalized) as any;
  const existing = db.query('SELECT id FROM waitlist WHERE lower(email)=?').get(normalized) as any;
  if (existing) return { ok: true, already: true, converted_user_id: existingUser?.id || null };
  db.query(`INSERT INTO waitlist(email,name,source,created_at,invited,converted_user_id) VALUES (?,?,?,?,0,?)`)
    .run(normalized, name, source, new Date().toISOString(), existingUser?.id || null);
  return { ok: true, already: false, converted_user_id: existingUser?.id || null };
}

export function markWaitlistInvited(id: number) {
  db.query('UPDATE waitlist SET invited=1 WHERE id=?').run(id);
  return { ok: true };
}

export function setUserAdmin(userId: string, isAdmin: boolean) {
  db.query('UPDATE users SET is_admin = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(isAdmin ? 1 : 0, userId);
  return { ok: true, is_admin: isAdmin ? 1 : 0 };
}

export function executeQuery(sql: string, params: any[] = []) {
  // Only allow SELECT queries for safety
  if (!sql.trim().toLowerCase().startsWith('select')) {
    throw new Error('Only SELECT queries allowed');
  }
  const stmt = db.query(sql);
  return stmt.all(...params);
}

export function deleteUser(userId: string) {
  db.query('DELETE FROM script_collaborators WHERE user_id = ?').run(userId);
  db.query('DELETE FROM scripts WHERE user_id = ?').run(userId);
  db.query('DELETE FROM users WHERE id = ?').run(userId);
  return { success: true };
}

export function deleteScript(scriptId: string) {
  db.query('DELETE FROM script_collaborators WHERE script_id = ?').run(scriptId);
  db.query('DELETE FROM scripts WHERE id = ?').run(scriptId);
  return { success: true };
}
