/**
 * Weekly Digest Email Automation
 * Runs every Monday 8 AM to send personalized writing progress emails
 */

import { Database } from 'bun:sqlite';
import { isTestEmail } from './test-accounts';

const DB_PATH = process.env.DB_PATH || './scriptflow.db';

let db: Database | null = null;

function getDb(): Database {
  if (!db) {
    db = new Database(DB_PATH);
    db.run("PRAGMA journal_mode = WAL");
  }
  return db;
}

// Ensure email_log table exists
function initEmailLog() {
  const database = getDb();
  database.run(`
    CREATE TABLE IF NOT EXISTS email_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      subject TEXT,
      sent_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

/**
 * Ensure the columns the recipient filter relies on exist.
 * The job can run standalone (cron) before the API has ever applied its migrations.
 */
function ensureRecipientColumns() {
  const database = getDb();
  const columns = database.query('PRAGMA table_info(users)').all() as { name: string }[];
  const names = new Set(columns.map((c) => c.name));

  if (!names.has('is_test_account')) {
    database.run('ALTER TABLE users ADD COLUMN is_test_account INTEGER NOT NULL DEFAULT 0');
  }
  if (!names.has('is_admin')) {
    database.run('ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0');
  }
  if (!names.has('is_owner')) {
    database.run('ALTER TABLE users ADD COLUMN is_owner INTEGER NOT NULL DEFAULT 0');
  }
  if (!names.has('marketing_consent')) {
    database.run('ALTER TABLE users ADD COLUMN marketing_consent INTEGER NOT NULL DEFAULT 0');
  }
  if (!names.has('date_of_birth')) {
    database.run('ALTER TABLE users ADD COLUMN date_of_birth TEXT');
  }
}

interface User {
  id: string;
  email: string;
  full_name?: string;
}

interface Activity {
  user_id: string;
  email: string;
  full_name: string;
  words_written: number;
  scenes_edited: number;
  ai_interactions: number;
  scripts_worked_on: number;
  script_titles: string[];
  current_streak: number;
}

function getWeeklyActivity(userId: string): Activity | null {
  const database = getDb();
  const user = database.query('SELECT id, email, full_name FROM users WHERE id = ?').get(userId) as User | undefined;
  if (!user) return null;

  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - now.getDay() + 1);
  monday.setHours(0, 0, 0, 0);
  const weekStart = monday.toISOString();

  // Get scripts updated this week
  const scripts = database.query(`
    SELECT id, title, content, updated_at 
    FROM scripts 
    WHERE user_id = ? AND updated_at >= ?
    ORDER BY updated_at DESC
  `).all(userId, weekStart) as any[];

  let totalWords = 0;
  let scenesEdited = 0;
  const scriptTitles: string[] = [];

  for (const script of scripts) {
    scriptTitles.push(script.title);
    const content = JSON.parse(script.content || '[]');
    const words = content.reduce((acc: number, block: any) => acc + (block.content || '').split(/\s+/).filter(Boolean).length, 0);
    totalWords += words;
    scenesEdited += content.filter((b: any) => b.type === 'scene' || b.type === 'action').length;
  }

  // Get AI usage this week (from monthly table)
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const aiUsage = database.query(`
    SELECT scene_generations, ai_suggestions 
    FROM ai_usage 
    WHERE user_id = ? AND month_year = ?
  `).get(userId, monthKey) as any;

  const aiInteractions = (aiUsage?.scene_generations || 0) + (aiUsage?.ai_suggestions || 0);

  // Calculate streak
  const streakResult = database.query(`
    SELECT COUNT(DISTINCT date(updated_at)) as active_days
    FROM scripts 
    WHERE user_id = ? AND updated_at >= date('now', '-30 days')
  `).get(userId) as any;

  return {
    user_id: userId,
    email: user.email,
    full_name: user.full_name || 'Writer',
    words_written: totalWords,
    scenes_edited: scenesEdited,
    ai_interactions: aiInteractions,
    scripts_worked_on: scripts.length,
    script_titles: scriptTitles,
    current_streak: streakResult?.active_days || 0,
  };
}

function generateDigestEmail(activity: Activity): { subject: string; html: string; text: string } {
  const name = activity.full_name.split(' ')[0] || 'Writer';
  const hasActivity = activity.words_written > 0 || activity.scenes_edited > 0 || activity.ai_interactions > 0;

  const subject = hasActivity 
    ? `📝 Your Weekly ScriptFlow Digest — ${activity.words_written.toLocaleString()} words this week`
    : `📝 Your Weekly ScriptFlow Digest — Time to write, ${name}!`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1f2937; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background: linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%); border-radius: 16px; padding: 32px; text-align: center; margin-bottom: 24px;">
    <h1 style="color: white; margin: 0 0 8px; font-size: 28px; font-weight: 800;">ScriptFlow</h1>
    <p style="color: rgba(255,255,255,0.9); margin: 0; font-size: 16px;">Your Weekly Writing Digest</p>
  </div>

  <p style="font-size: 18px; color: #374151;">Hey ${name},</p>

  ${hasActivity ? `
    <p style="color: #4b5563;">Here's your writing progress for the week of <strong>${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}</strong>:</p>
  ` : `
    <p style="color: #4b5563;">You didn't write this week — but that's okay. Every week is a fresh start. 🌱</p>
  `}

  <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin: 24px 0;">
    <div style="background: #f3f4f6; border-radius: 12px; padding: 20px; text-align: center;">
      <div style="font-size: 32px; font-weight: 800; color: #8b5cf6;">${activity.words_written.toLocaleString()}</div>
      <div style="font-size: 13px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.05em;">Words Written</div>
    </div>
    <div style="background: #f3f4f6; border-radius: 12px; padding: 20px; text-align: center;">
      <div style="font-size: 32px; font-weight: 800; color: #ec4899;">${activity.scenes_edited}</div>
      <div style="font-size: 13px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.05em;">Scenes Touched</div>
    </div>
    <div style="background: #f3f4f6; border-radius: 12px; padding: 20px; text-align: center;">
      <div style="font-size: 32px; font-weight: 800; color: #06b6d4;">${activity.ai_interactions}</div>
      <div style="font-size: 13px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.05em;">AI Interactions</div>
    </div>
    <div style="background: #f3f4f6; border-radius: 12px; padding: 20px; text-align: center;">
      <div style="font-size: 32px; font-weight: 800; color: #22c55e;">${activity.current_streak}</div>
      <div style="font-size: 13px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.05em;">Day Streak</div>
    </div>
  </div>

  ${activity.script_titles.length > 0 ? `
    <div style="margin: 24px 0;">
      <h3 style="font-size: 16px; font-weight: 700; color: #1f2937; margin-bottom: 12px;">Scripts You Worked On</h3>
      <ul style="margin: 0; padding-left: 20px; color: #4b5563;">
        ${activity.script_titles.map(t => `<li style="margin-bottom: 4px;">${t}</li>`).join('')}
      </ul>
    </div>
  ` : ''}

  <div style="background: #fef3c7; border-radius: 12px; padding: 20px; margin: 24px 0; border-left: 4px solid #f59e0b;">
    <h3 style="margin: 0 0 12px; font-size: 16px; color: #92400e;">🎯 This Week's Challenge</h3>
    <p style="margin: 0; color: #92400e; font-size: 14px;">
      ${getWeeklyChallenge(activity)}
    </p>
  </div>

  <div style="text-align: center; margin: 32px 0;">
    <a href="${process.env.SCRIPTFLOW_PUBLIC_URL || 'https://www.skriptflo.com'}/dashboard" style="display: inline-block; background: linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%); color: white; padding: 14px 32px; border-radius: 10px; font-weight: 600; text-decoration: none; font-size: 16px;">
      Continue Writing →
    </a>
  </div>

  <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 32px 0;">

  <p style="font-size: 12px; color: #9ca3af; text-align: center; margin: 0;">
    You're receiving this because you're a ScriptFlow writer.<br>
    <a href="${process.env.SCRIPTFLOW_PUBLIC_URL || 'https://www.skriptflo.com'}/profile" style="color: #8b5cf6;">Manage preferences</a> | 
    <a href="${process.env.SCRIPTFLOW_PUBLIC_URL || 'https://www.skriptflo.com'}/unsubscribe" style="color: #8b5cf6;">Unsubscribe</a>
  </p>

  <p style="font-size: 12px; color: #9ca3af; text-align: center; margin-top: 16px;">
    Made with ❤️ for African storytellers • ScriptFlow Team
  </p>
</body>
</html>
  `.trim();

  const text = `
ScriptFlow Weekly Digest — ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}

Hey ${name},

${hasActivity ? `Here's your writing progress this week:` : `You didn't write this week — but that's okay. Every week is a fresh start.`}

📊 YOUR STATS
• Words Written: ${activity.words_written.toLocaleString()}
• Scenes Touched: ${activity.scenes_edited}
• AI Interactions: ${activity.ai_interactions}
• Day Streak: ${activity.current_streak}

${activity.script_titles.length > 0 ? `Scripts Worked On:\n${activity.script_titles.map(t => `  • ${t}`).join('\n')}` : ''}

🎯 THIS WEEK'S CHALLENGE
${getWeeklyChallenge(activity)}

Continue writing: ${process.env.SCRIPTFLOW_PUBLIC_URL || 'https://www.skriptflo.com'}/dashboard

---
ScriptFlow — Empowering African Storytellers
Manage preferences: ${process.env.SCRIPTFLOW_PUBLIC_URL || 'https://www.skriptflo.com'}/profile
  `.trim();

  return { subject, html, text };
}

function getWeeklyChallenge(activity: Activity): string {
  const challenges = [
    "Write 500 words on your current script — just 20 minutes a day.",
    "Polish one dialogue exchange using AI Dialogue Polish tool.",
    "Brainstorm 3 new loglines for your next project.",
    "Map your protagonist's character arc using the Character Arc Tracker.",
    "Run a Coverage Report on your latest draft.",
    "Write a scene from your antagonist's perspective.",
    "Interview your main character using Character Chat.",
  ];

  if (activity.words_written === 0) return challenges[0]!;
  if (activity.ai_interactions === 0) return challenges[1]!;
  if (activity.scripts_worked_on === 1) return challenges[2]!;
  if (activity.current_streak < 3) return challenges[0]!;
  
  return challenges[Math.floor(Math.random() * challenges.length)] ?? challenges[0]!;
}

async function sendEmail(to: string, subject: string, html: string, text: string): Promise<boolean> {
  try {
    const apiUrl = process.env.SCRIPTFLOW_PUBLIC_URL || process.env.API_URL || 'https://www.skriptflo.com';
    const response = await fetch(`${apiUrl}/api/email/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to, subject, html, text }),
    });
    return response.ok;
  } catch (err) {
    console.error('Failed to send email:', err);
    return false;
  }
}

export async function runWeeklyDigest(): Promise<{ sent: number; failed: number; skipped: number }> {
  initEmailLog();
  ensureRecipientColumns();
  console.log('[WeeklyDigest] Starting weekly digest job...');
  console.log('[WeeklyDigest] DB:', DB_PATH);
  console.log('[WeeklyDigest] API:', process.env.SCRIPTFLOW_PUBLIC_URL || process.env.API_URL || 'https://www.skriptflo.com');
  
  const database = getDb();
  
  // Check if users table exists
  const tables = database.query("SELECT name FROM sqlite_master WHERE type='table' AND name='users'").all();
  if (tables.length === 0) {
    console.log('[WeeklyDigest] Users table not found, skipping');
    return { sent: 0, failed: 0, skipped: 0 };
  }
  
  // Recipients: real accounts only.
  // Excluded: the owner, admins, and every test/QA account (nightly-*, qa-*, e2eprof*,
  // example.com / example.invalid, ...). Sending customer-facing lifecycle email to
  // synthetic accounts dilutes real activation and burns the sending quota.
  const candidates = database.query(`
    SELECT id, email FROM users
    WHERE COALESCE(is_owner, 0) != 1
      AND COALESCE(is_admin, 0) != 1
      AND COALESCE(is_test_account, 0) = 0
      AND COALESCE(marketing_consent, 0) = 1
  `).all() as { id: string; email: string }[];

  const users = candidates.filter((user) => !isTestEmail(user.email));
  const skippedCandidates = candidates.length - users.length;
  console.log(
    `[WeeklyDigest] ${users.length} real recipients (${skippedCandidates} test/QA accounts excluded, ` +
    `${totalUsers(database)} accounts scanned)`,
  );
  
  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const user of users) {
    try {
      const activity = getWeeklyActivity(user.id);
      if (!activity) continue;

      // Only send if there's activity OR it's been 14+ days since last email
      const lastEmail = database.query(`
        SELECT sent_at FROM email_log 
        WHERE user_id = ? AND type = 'weekly_digest' 
        ORDER BY sent_at DESC LIMIT 1
      `).get(user.id) as { sent_at: string } | undefined;

      const shouldSend = activity.words_written > 0 || 
                        activity.scenes_edited > 0 || 
                        activity.ai_interactions > 0 ||
                        !lastEmail ||
                        new Date(lastEmail.sent_at) < new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);

      if (!shouldSend) {
        console.log(`[WeeklyDigest] Skipping ${activity.email} - no activity and recent email sent`);
        skipped++;
        continue;
      }

      const { subject, html, text } = generateDigestEmail(activity);
      const success = await sendEmail(activity.email, subject, html, text);

      if (success) {
        sent++;
        database.run(`
          INSERT INTO email_log (user_id, type, subject, sent_at)
          VALUES (?, 'weekly_digest', ?, datetime('now'))
        `, [user.id, subject]);
        console.log(`[WeeklyDigest] ✓ Sent to ${activity.email}`);
      } else {
        failed++;
        console.error(`[WeeklyDigest] ✗ Failed to send to ${activity.email}`);
      }

      await new Promise(r => setTimeout(r, 100));
    } catch (err) {
      console.error(`[WeeklyDigest] Error for user ${user.id}:`, err);
      failed++;
    }
  }

  console.log(`[WeeklyDigest] Complete: ${sent} sent, ${failed} failed, ${skipped} skipped`);
  return { sent, failed, skipped };
}

function totalUsers(database: Database): number {
  const row = database.query('SELECT COUNT(*) AS count FROM users').get() as { count: number } | undefined;
  return row?.count || 0;
}

// Allow running directly
if (import.meta.main) {
  runWeeklyDigest().then(({ sent, failed }) => {
    console.log(`Done: ${sent} sent, ${failed} failed`);
    process.exit(failed > 0 && sent === 0 ? 1 : 0);
  }).catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
  });
}
