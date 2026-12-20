import 'dotenv/config';
import { Database } from 'bun:sqlite';
import { isTestEmail } from './test-accounts';
import { sendEmail } from './agentmail';

const db = new Database(process.env.DB_PATH || './scriptflow.db');
db.run('PRAGMA journal_mode = WAL');

type User = {
  id: string;
  email: string;
  full_name: string | null;
  last_seen_at: string | null;
  last_login_at: string | null;
  created_at: string;
};

function ensureSchema() {
  db.run(`
    CREATE TABLE IF NOT EXISTS email_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      subject TEXT,
      sent_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  db.run('CREATE INDEX IF NOT EXISTS idx_email_log_user_type_sent ON email_log(user_id, type, sent_at)');
  db.run(`
    CREATE TABLE IF NOT EXISTS inactive_reminder_claims (
      user_id TEXT PRIMARY KEY,
      claimed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

function getUserColumns() {
  return new Set((db.query('PRAGMA table_info(users)').all() as { name: string }[]).map((column) => column.name));
}

function userSelect(columns: Set<string>) {
  const value = (column: string, fallback: string) => columns.has(column) ? column : fallback;
  return `
    SELECT id, email,
      ${value('full_name', 'NULL')} AS full_name,
      ${value('last_seen_at', 'NULL')} AS last_seen_at,
      ${value('last_login_at', 'NULL')} AS last_login_at,
      ${value('created_at', "datetime('now')")} AS created_at
    FROM users
  `;
}

const escapeHtml = (value: string) => value
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/\"/g, '&quot;')
  .replace(/'/g, '&#39;');

export function inactiveReminderContent(user: Pick<User, 'full_name'>) {
  const firstName = user.full_name?.trim().split(/\s+/)[0] || 'Writer';
  const safeName = escapeHtml(firstName);
  const dashboardUrl = 'https://www.skriptflo.com/dashboard';
  const preferencesUrl = 'https://www.skriptflo.com/profile';
  const subject = 'Your next ScriptFlow scene is waiting';
  const text = `Hi ${firstName},\n\nIt's been a little while since you last visited ScriptFlow. Whenever you're ready, your stories and writing tools are here for you.\n\nContinue writing: ${dashboardUrl}\n\nYou can manage product email preferences in your ScriptFlow profile: ${preferencesUrl}\n\n— The ScriptFlow Team`;
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#f5f3ff;font-family:Arial,sans-serif;color:#27233a;line-height:1.6"><div style="max-width:560px;margin:32px auto;padding:0 16px"><div style="background:#7c3aed;color:#fff;padding:22px 26px;border-radius:16px 16px 0 0"><div style="font-size:24px;font-weight:700">ScriptFlow</div><div style="opacity:.9">Your stories are still here.</div></div><div style="background:#fff;padding:28px 26px;border:1px solid #e9e5f2;border-radius:0 0 16px 16px"><h1 style="font-size:22px;margin:0 0 12px">Hi ${safeName},</h1><p>It's been a little while since you last visited ScriptFlow. Whenever you're ready, your stories and writing tools are here for you.</p><p style="text-align:center;margin:26px 0"><a href="${dashboardUrl}" style="display:inline-block;background:#7c3aed;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:9px">Continue writing</a></p><p style="font-size:13px;color:#6b6678">You can manage product email preferences in your <a href="${preferencesUrl}" style="color:#6d28d9">ScriptFlow profile</a>.</p><p style="margin-bottom:0">— The ScriptFlow Team</p></div></div></body></html>`;
  return { subject, text, html };
}

export async function runInactiveUserReminders(options: { dryRun?: boolean } = {}) {
  ensureSchema();
  const columns = getUserColumns();
  const required = ['id', 'email', 'created_at'];
  const missing = required.filter((name) => !columns.has(name));
  if (missing.length) throw new Error(`users table is missing required columns: ${missing.join(', ')}`);

  const filter = (column: string) => columns.has(column) ? `COALESCE(${column}, 0) = 0` : '1 = 0';
  const ownerEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const ownerFilter = columns.has('is_owner') ? filter('is_owner') : ownerEmail ? 'lower(email) != lower(?)' : '1 = 0';
  const consentFilter = columns.has('marketing_consent') ? 'COALESCE(marketing_consent, 0) = 1' : '1 = 0';
  const activityColumns = ['last_seen_at', 'last_login_at'].filter((name) => columns.has(name));
  const lastActivity = `COALESCE(${[...activityColumns, 'created_at'].join(', ')})`;
  const baseQuery = userSelect(columns);
  const candidates = db.query(`
    ${baseQuery}
    WHERE ${ownerFilter}
      AND ${filter('is_admin')}
      AND ${filter('is_test_account')}
      AND ${consentFilter}
      AND ${lastActivity} <= datetime('now', '-7 days')
    ORDER BY ${lastActivity} ASC
  `).all(...(!columns.has('is_owner') ? [ownerEmail!] : [])) as User[];

  if (options.dryRun) {
    console.log(`[InactiveReminder] Dry run: ${candidates.length} eligible opted-in account(s); no emails sent`);
    db.close();
    return { eligible: candidates.length, sent: 0, failed: 0, skipped: 0, dryRun: true };
  }

  let sent = 0;
  let failed = 0;
  let skipped = 0;

  try {
    for (const candidate of candidates) {
      if (isTestEmail(candidate.email)) {
        skipped++;
        continue;
      }

      const claim = db.transaction(() => {
        const stillEligible = db.query(`
          SELECT 1 FROM users
          WHERE id = ?
            AND ${ownerFilter}
            AND ${filter('is_admin')}
            AND ${filter('is_test_account')}
            AND ${consentFilter}
            AND ${lastActivity} <= datetime('now', '-7 days')
        `).get(...[candidate.id, ...(!columns.has('is_owner') ? [ownerEmail!] : [])]);
        if (!stillEligible) return false;

        const recentlySent = db.query(`
          SELECT 1 FROM email_log
          WHERE user_id = ? AND type = 'inactive_reminder'
            AND sent_at > datetime('now', '-7 days')
          LIMIT 1
        `).get(candidate.id);
        if (recentlySent) return false;

        return db.query(`
          INSERT INTO inactive_reminder_claims (user_id, claimed_at)
          VALUES (?, CURRENT_TIMESTAMP)
          ON CONFLICT(user_id) DO UPDATE SET claimed_at = CURRENT_TIMESTAMP
          WHERE claimed_at <= datetime('now', '-10 minutes')
        `).run(candidate.id).changes === 1;
      })();

      if (!claim) {
        skipped++;
        continue;
      }

      try {
        const currentUser = db.query(`
          ${baseQuery}
          WHERE id = ?
            AND ${ownerFilter}
            AND ${filter('is_admin')}
            AND ${filter('is_test_account')}
            AND ${consentFilter}
            AND ${lastActivity} <= datetime('now', '-7 days')
        `).get(...[candidate.id, ...(!columns.has('is_owner') ? [ownerEmail!] : [])]) as User | undefined;
        if (!currentUser) {
          skipped++;
          db.query('DELETE FROM inactive_reminder_claims WHERE user_id = ?').run(candidate.id);
          continue;
        }
        const { subject, text, html } = inactiveReminderContent(currentUser);
        const result = await sendEmail(currentUser.email, subject, text, html);
        if (!result.success) {
          failed++;
          console.error(`[InactiveReminder] Delivery failed for user ${currentUser.id}: ${result.error || 'unknown error'}`);
          db.query('DELETE FROM inactive_reminder_claims WHERE user_id = ?').run(candidate.id);
          continue;
        }

        db.transaction(() => {
          db.query(`
            INSERT INTO email_log (user_id, type, subject, sent_at)
            VALUES (?, 'inactive_reminder', ?, CURRENT_TIMESTAMP)
          `).run(currentUser.id, subject);
          db.query('DELETE FROM inactive_reminder_claims WHERE user_id = ?').run(candidate.id);
        })();
        sent++;
      } catch (error) {
        db.query('DELETE FROM inactive_reminder_claims WHERE user_id = ?').run(candidate.id);
        throw error;
      }
    }
  } finally {
    db.close();
  }

  console.log(`[InactiveReminder] Complete: ${sent} sent, ${failed} failed, ${skipped} skipped`);
  return { eligible: candidates.length, sent, failed, skipped, dryRun: false };
}

if (import.meta.main) {
  const dryRun = Bun.argv.includes('--dry-run');
  runInactiveUserReminders({ dryRun }).then(({ failed }) => {
    process.exit(failed > 0 ? 1 : 0);
  }).catch((error) => {
    console.error('[InactiveReminder] Job failed:', error);
    try { db.close(); } catch {}
    process.exit(1);
  });
}
