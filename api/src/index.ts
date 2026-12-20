import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import authRoutes from './routes/auth';
import { z } from 'zod';
import { initDb, db } from './db';
import {
  hashPassword,
  verifyPassword,
  generateToken,
  verifyToken,
  generateUserId,
  generateScriptId,
} from './auth';
import { isAdmin, getAllUsers, getAllScripts, getStats, getWaitlist, addWaitlistEntry, markWaitlistInvited, executeQuery, deleteUser, deleteScript, setUserAdmin } from './admin';
import { serveStatic } from '@hono/node-server/serve-static';
import { handleTelegramWebhook } from './telegram';
import { sendScriptBackupEmail, sendWaitlistInviteEmail } from './agentmail';
import { isAdminLockedOut, recordAdminFailure, clearAdminFailures } from './security';
import {
  initPaymentsDb,
  initiatePayment,
  verifyTransaction,
  verifyWebhookSignature,
  handlePaymentWebhook,
  handleSuccessfulPayment,
  getUserSubscription,
  getPlans,
  getUsageStats,
  canUseFeature,
  incrementUsage,
  incrementTelegramUsage,
  PRICING_PLANS,
} from './payments';

import { publishJob, busAvailable, subscribeJob } from './nats-bus';
import { createJob as registerJob, getJob, queueStoryboardJob, onJobEvent, jobSnapshot } from './jobs';
import { runStoryboardCore } from './storyboard-core';

initDb();
initPaymentsDb();

const app = new Hono();

const collaboratorInviteSchema = z.object({
  email: z.string().trim().email().max(254),
  role: z.enum(['editor', 'viewer']).optional(),
}).strict();
const collaboratorRoleSchema = z.object({
  role: z.enum(['editor', 'viewer']),
}).strict();
app.use(cors({ origin: '*', allowHeaders: ['Authorization', 'Content-Type'] }));
app.use(logger());

// Mount modular auth routes (forgot/reset/profile etc)
app.route('/api/auth', authRoutes);

// Auth middleware
const authMiddleware = async (c: any, next: any) => {
  const auth = c.req.header('authorization');
  if (!auth?.startsWith('Bearer ')) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  const token = auth.slice(7);
  const payload = verifyToken(token);
  if (!payload) {
    return c.json({ error: 'Invalid token' }, 401);
  }
  c.set('user', payload);
  // lightweight last-seen touch (throttled by minute in SQL)
  try {
    db.query("UPDATE users SET last_seen_at = CURRENT_TIMESTAMP WHERE id = ? AND (last_seen_at IS NULL OR last_seen_at < datetime('now', '-5 minutes'))").run(payload.userId);
  } catch {}
  await next();
};

// Admin middleware — strict: valid token + live admin flag + brute-force lockout + no-store
const adminMiddleware = async (c: any, next: any) => {
  c.header('Cache-Control', 'no-store');
  c.header('X-Frame-Options', 'DENY');
  c.header('X-Content-Type-Options', 'nosniff');

  const ip = c.req.header('x-forwarded-for') || c.req.header('x-real-ip') || 'unknown';
  if (isAdminLockedOut(ip)) {
    return c.json({ error: 'Too many failed admin attempts. Try again later.' }, 429);
  }

  const auth = c.req.header('authorization');
  if (!auth?.startsWith('Bearer ')) {
    recordAdminFailure(ip);
    return c.json({ error: 'Unauthorized' }, 401);
  }
  const token = auth.slice(7);
  const payload = verifyToken(token);
  if (!payload) {
    recordAdminFailure(ip);
    return c.json({ error: 'Invalid token' }, 401);
  }
  // Re-check admin flag from DB on every request (never trust the token claims alone).
  if (!isAdmin(payload.userId)) {
    recordAdminFailure(ip);
    return c.json({ error: 'Admin access required' }, 403);
  }
  clearAdminFailures(ip);
  c.set('user', payload);
  await next();
};

// ==================== AUTH ROUTES ====================

// Auth routes are handled by ./routes/auth (mounted above).

// ==================== SCRIPTS ROUTES ====================

// Notifications - list user's notifications
app.get('/api/notifications', authMiddleware, (c) => {
  const user = c.get('user');
  const rows = db.query(
    'SELECT id, user_id, title, message, type, is_read, link, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 100'
  ).all(user.userId) as any[];
  return c.json(rows.map((row) => ({ ...row, is_read: Boolean(row.is_read) })));
});

app.patch('/api/notifications/:id/read', authMiddleware, (c) => {
  const user = c.get('user');
  const result = db.query('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?')
    .run(c.req.param('id'), user.userId);
  if (result.changes === 0) return c.json({ error: 'Notification not found' }, 404);
  return c.json({ success: true });
});

app.post('/api/notifications/read-all', authMiddleware, (c) => {
  const user = c.get('user');
  db.query('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0').run(user.userId);
  return c.json({ success: true });
});

app.get('/api/scripts/:id/call-sheet', authMiddleware, (c) => {
  const user = c.get('user');
  const scriptId = c.req.param('id');
  const script = db.query('SELECT user_id FROM scripts WHERE id = ?').get(scriptId) as any;
  if (!script) return c.json({ error: 'Script not found' }, 404);
  if (script.user_id !== user.userId) {
    const collaborator = db.query('SELECT id FROM script_collaborators WHERE script_id = ? AND user_id = ?').get(scriptId, user.userId);
    if (!collaborator) return c.json({ error: 'Script not found' }, 404);
  }
  const row = db.query('SELECT schedule, cast_calls, weather FROM call_sheets WHERE script_id = ?').get(scriptId) as any;
  if (!row) return c.json(null);
  return c.json({
    schedule: JSON.parse(row.schedule || '[]'),
    cast_calls: JSON.parse(row.cast_calls || '[]'),
    weather: JSON.parse(row.weather || '{}'),
  });
});

app.put('/api/scripts/:id/call-sheet', authMiddleware, async (c) => {
  const user = c.get('user');
  const scriptId = c.req.param('id');
  const script = db.query('SELECT user_id FROM scripts WHERE id = ?').get(scriptId) as any;
  if (!script) return c.json({ error: 'Script not found' }, 404);
  if (script.user_id !== user.userId) {
    const collaborator = db.query("SELECT id FROM script_collaborators WHERE script_id = ? AND user_id = ? AND role = 'editor'").get(scriptId, user.userId);
    if (!collaborator) return c.json({ error: 'Permission denied' }, 403);
  }
  const body = await c.req.json().catch(() => null);
  if (!body || !Array.isArray(body.schedule) || !Array.isArray(body.cast_calls) || typeof body.weather !== 'object' || body.weather === null) {
    return c.json({ error: 'Invalid call sheet data' }, 400);
  }
  db.query(`INSERT INTO call_sheets (script_id, user_id, schedule, cast_calls, weather, updated_at)
    VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(script_id) DO UPDATE SET user_id = excluded.user_id, schedule = excluded.schedule,
      cast_calls = excluded.cast_calls, weather = excluded.weather, updated_at = CURRENT_TIMESTAMP`)
    .run(scriptId, user.userId, JSON.stringify(body.schedule), JSON.stringify(body.cast_calls), JSON.stringify(body.weather));
  return c.json({ success: true });
});

app.get('/api/scripts', authMiddleware, (c) => {
  const user = c.get('user');
  
  // Get scripts owned by user
  const ownedStmt = db.query('SELECT * FROM scripts WHERE user_id = ? ORDER BY updated_at DESC');
  const owned = ownedStmt.all(user.userId);
  
  // Get scripts where user is collaborator
  const collabStmt = db.query(`
    SELECT s.* FROM scripts s 
    JOIN script_collaborators sc ON s.id = sc.script_id 
    WHERE sc.user_id = ? ORDER BY s.updated_at DESC
  `);
  const collab = collabStmt.all(user.userId);
  
  const allScripts = [...owned, ...collab];
  
  // Remove duplicates by ID
  const uniqueScripts = Array.from(new Map(allScripts.map((s: any) => [s.id, s])).values());
  
  return c.json(uniqueScripts);
});

// Get single script
app.get('/api/scripts/:id', authMiddleware, (c) => {
  const user = c.get('user');
  const id = c.req.param('id');

  const stmt = db.query('SELECT * FROM scripts WHERE id = ?');
  const script = stmt.get(id) as any;
  
  if (!script) {
    return c.json({ error: 'Not found' }, 404);
  }

  if (script.user_id !== user.userId) {
    const collabStmt = db.query('SELECT role FROM script_collaborators WHERE script_id = ? AND user_id = ?');
    const collab = collabStmt.get(id, user.userId) as any;
    if (!collab) {
      return c.json({ error: 'Not found' }, 404);
    }
  }

  return c.json(script);
});

// Create script
app.post('/api/scripts', authMiddleware, async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const { title, author, content } = body;

  const limit = canUseFeature(user.userId, 'create_script');
  if (!limit.allowed) {
    return c.json({ error: limit.reason || 'Script limit reached. Upgrade your plan to create more scripts.', code: 'PLAN_LIMIT', upgradeUrl: '/pricing' }, 403);
  }

  const id = generateScriptId();
  const now = new Date().toISOString();

  const stmt = db.query(
    'INSERT INTO scripts (id, user_id, title, author, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  stmt.run(id, user.userId, title || 'Untitled', author || '', JSON.stringify(content || []), now, now);

  // Return the created script
  const getStmt = db.query('SELECT * FROM scripts WHERE id = ?');
  const script = getStmt.get(id);
  return c.json(script, 201);
});

// Update script
app.patch('/api/scripts/:id', authMiddleware, async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const body = await c.req.json();

  // Check ownership or edit permission
  const checkStmt = db.query('SELECT user_id FROM scripts WHERE id = ?');
  const script = checkStmt.get(id) as any;
  
  if (!script) {
    return c.json({ error: 'Not found' }, 404);
  }

  if (script.user_id !== user.userId) {
    const collabStmt = db.query("SELECT role FROM script_collaborators WHERE script_id = ? AND user_id = ? AND role = 'editor'");
    const collab = collabStmt.get(id, user.userId) as any;
    if (!collab) {
      return c.json({ error: 'Permission denied' }, 403);
    }
  }

  const updates: string[] = [];
  const values: any[] = [];

  if (body.title !== undefined) {
    updates.push('title = ?');
    values.push(body.title);
  }
  if (body.author !== undefined) {
    updates.push('author = ?');
    values.push(body.author);
  }
  if (body.content !== undefined) {
    updates.push('content = ?');
    values.push(JSON.stringify(body.content));
  }

  if (updates.length === 0) {
    return c.json({ error: 'No fields to update' }, 400);
  }

  updates.push('updated_at = ?');
  values.push(new Date().toISOString());
  values.push(id);

  const updateStmt = db.query(`UPDATE scripts SET ${updates.join(', ')} WHERE id = ?`);
  updateStmt.run(...values);

  return c.json({ success: true });
});

// Delete script
app.delete('/api/scripts/:id', authMiddleware, (c) => {
  const user = c.get('user');
  const id = c.req.param('id');

  const checkStmt = db.query('SELECT user_id FROM scripts WHERE id = ?');
  const script = checkStmt.get(id) as any;
  
  if (!script || script.user_id !== user.userId) {
    return c.json({ error: 'Not found' }, 404);
  }

  const deleteStmt = db.query('DELETE FROM scripts WHERE id = ?');
  deleteStmt.run(id);
  
  return c.json({ success: true });
});

// Backup script to user's email
app.post('/api/scripts/:id/email-backup', authMiddleware, async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({} as any));
  const origin = (c.req.header('origin') || process.env.SCRIPTFLOW_PUBLIC_URL || 'https://www.skriptflo.com').replace(/\/$/, '');

  const script = db.query('SELECT * FROM scripts WHERE id = ?').get(id) as any;
  if (!script) return c.json({ error: 'Not found' }, 404);

  // Owner or collaborator can backup
  if (script.user_id !== user.userId) {
    const collab = db.query('SELECT role FROM script_collaborators WHERE script_id = ? AND user_id = ?').get(id, user.userId) as any;
    if (!collab) return c.json({ error: 'Not found' }, 404);
  }

  const u = db.query('SELECT email FROM users WHERE id = ?').get(user.userId) as any;
  const toEmail = (body?.email && String(body.email).trim()) || u?.email;
  if (!toEmail) return c.json({ error: 'No email address found for user' }, 400);

  const result = await sendScriptBackupEmail(toEmail, script.title || 'Untitled Script', script.content || '', script.id, origin);
  if (!result.success) return c.json({ error: result.error || 'Failed to send backup email' }, 500);
  return c.json({ success: true, email: toEmail, scriptId: id, title: script.title });
});

// Backup all user's scripts to their email
app.post('/api/scripts/email-backup-all', authMiddleware, async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({} as any));
  const origin = (c.req.header('origin') || process.env.SCRIPTFLOW_PUBLIC_URL || 'https://www.skriptflo.com').replace(/\/$/, '');
  const u = db.query('SELECT email FROM users WHERE id = ?').get(user.userId) as any;
  const toEmail = (body?.email && String(body.email).trim()) || u?.email;
  if (!toEmail) return c.json({ error: 'No email address found for user' }, 400);

  const owned = db.query('SELECT * FROM scripts WHERE user_id = ? ORDER BY updated_at DESC').all(user.userId) as any[];
  if (!owned.length) return c.json({ success: true, sent: 0, email: toEmail, message: 'No scripts to backup' });

  let sent = 0;
  const failed: any[] = [];
  for (const script of owned) {
    const result = await sendScriptBackupEmail(toEmail, script.title || 'Untitled Script', script.content || '', script.id, origin);
    if (result.success) sent++;
    else failed.push({ id: script.id, title: script.title, error: result.error });
  }
  return c.json({ success: failed.length === 0, sent, total: owned.length, failed, email: toEmail });
});

// ==================== COLLABORATORS ====================

// Invite collaborator to a script (by email — user doesn't need to exist yet)
app.post('/api/scripts/:id/collaborators', authMiddleware, async (c) => {
  const user = c.get('user');
  const scriptId = c.req.param('id');
  const parsed = collaboratorInviteSchema.safeParse(await c.req.json());
  if (!parsed.success) return c.json({ error: 'A valid email and role (editor or viewer) are required' }, 400);
  const { email, role = 'viewer' } = parsed.data;

  // Check ownership
  const checkStmt = db.query('SELECT user_id, title FROM scripts WHERE id = ?');
  const script = checkStmt.get(scriptId) as any;
  if (!script || script.user_id !== user.userId) {
    return c.json({ error: 'Permission denied' }, 403);
  }

  // Can't invite yourself
  if (email.toLowerCase() === String(user.email || '').toLowerCase()) {
    return c.json({ error: 'Cannot invite yourself' }, 400);
  }

  // Check if user exists — if so, link user_id; otherwise pending invite
  const userStmt = db.query('SELECT id FROM users WHERE email = ?');
  const existingUser = userStmt.get(email.toLowerCase()) as any;

  try {
    const insertStmt = db.query(
      'INSERT INTO script_collaborators (script_id, user_id, email, role, status) VALUES (?, ?, ?, ?, ?)'
    );
    insertStmt.run(
      scriptId,
      existingUser?.id || null,
      email.toLowerCase(),
      role,
      existingUser ? 'active' : 'pending'
    );
    return c.json({ success: true }, 201);
  } catch {
    return c.json({ error: 'Already a collaborator' }, 409);
  }
});

// List collaborators for a script
app.get('/api/scripts/:id/collaborators', authMiddleware, (c) => {
  const user = c.get('user');
  const scriptId = c.req.param('id');

  const checkStmt = db.query('SELECT user_id FROM scripts WHERE id = ?');
  const script = checkStmt.get(scriptId) as any;
  if (!script) return c.json({ error: 'Not found' }, 404);

  // Must be owner or collaborator
  if (script.user_id !== user.userId) {
    const collabStmt = db.query('SELECT id FROM script_collaborators WHERE script_id = ? AND email = ?');
    const collab = collabStmt.get(scriptId, user.email);
    if (!collab) return c.json({ error: 'Not found' }, 404);
  }

  const listStmt = db.query('SELECT id, email, role, status, created_at FROM script_collaborators WHERE script_id = ?');
  return c.json(listStmt.all(scriptId));
});

// Update collaborator role
app.patch('/api/scripts/:id/collaborators/:collabId', authMiddleware, async (c) => {
  const user = c.get('user');
  const scriptId = c.req.param('id');
  const collabId = c.req.param('collabId');
  const parsed = collaboratorRoleSchema.safeParse(await c.req.json());
  if (!parsed.success) return c.json({ error: 'Role must be editor or viewer' }, 400);
  const { role } = parsed.data;

  const checkStmt = db.query('SELECT user_id FROM scripts WHERE id = ?');
  const script = checkStmt.get(scriptId) as any;
  if (!script || script.user_id !== user.userId) {
    return c.json({ error: 'Permission denied' }, 403);
  }

  const updateStmt = db.query('UPDATE script_collaborators SET role = ? WHERE id = ? AND script_id = ?');
  const result = updateStmt.run(role, collabId, scriptId);
  if (result.changes === 0) return c.json({ error: 'Collaborator not found' }, 404);
  return c.json({ success: true });
});

// Remove collaborator
app.delete('/api/scripts/:id/collaborators/:collabId', authMiddleware, (c) => {
  const user = c.get('user');
  const scriptId = c.req.param('id');
  const collabId = c.req.param('collabId');

  const checkStmt = db.query('SELECT user_id FROM scripts WHERE id = ?');
  const script = checkStmt.get(scriptId) as any;
  if (!script || script.user_id !== user.userId) {
    return c.json({ error: 'Permission denied' }, 403);
  }

  const deleteStmt = db.query('DELETE FROM script_collaborators WHERE id = ? AND script_id = ?');
  deleteStmt.run(collabId, scriptId);
  return c.json({ success: true });
});

// Get all collaborators across all user's scripts (for Profile Teams tab)
app.get('/api/collaborators', authMiddleware, (c) => {
  const user = c.get('user');

  const stmt = db.query(`
    SELECT sc.id, sc.script_id, sc.email, sc.role, sc.status, sc.created_at, s.title as script_title
    FROM script_collaborators sc
    JOIN scripts s ON sc.script_id = s.id
    WHERE s.user_id = ?
    ORDER BY sc.created_at DESC
  `);
  return c.json(stmt.all(user.userId));
});

// Get total unique collaborator count for a user
app.get('/api/collaborators/count', authMiddleware, (c) => {
  const user = c.get('user');

  const stmt = db.query(`
    SELECT COUNT(DISTINCT email) as count
    FROM script_collaborators sc
    JOIN scripts s ON sc.script_id = s.id
    WHERE s.user_id = ?
  `);
  const result = stmt.get(user.userId) as any;
  return c.json({ count: result?.count || 0 });
});

// ==================== ADMIN AI MODEL MANAGEMENT ====================

// Get current AI configuration (admin only)
app.get('/api/admin/ai-model', adminMiddleware, (c) => {
  return c.json({
    primary: {
      provider: 'IFM K2-Horizon',
      model: process.env.AI_MODEL || 'IFM/K2-Horizon-375B-A23B',
      baseUrl: process.env.AI_BASE_URL || 'https://api.ifm.ai/v1',
      configured: !!(process.env.AI_API_KEY && process.env.AI_BASE_URL && process.env.AI_MODEL),
    },
    fallback: {
      provider: 'NVIDIA NIM',
      model: process.env.NVIDIA_MODEL || 'moonshotai/kimi-k2.5',
      baseUrl: process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1',
      configured: !!process.env.NVIDIA_API_KEY,
    },
    secondaryFallback: {
      provider: 'NVIDIA NIM (Secondary)',
      model: process.env.NVIDIA_FALLBACK_MODEL || 'qwen/qwen3.5-122b-a10b',
      configured: !!process.env.NVIDIA_FALLBACK_KEY,
    },
    availableModels: [
      { id: 'k2-horizon', name: 'IFM K2-Horizon 375B', provider: 'IFM', model: 'IFM/K2-Horizon-375B-A23B' },
      { id: 'kimi-k2.5', name: 'Kimi K2.5', provider: 'NVIDIA', model: 'moonshotai/kimi-k2.5' },
      { id: 'qwen-3.5', name: 'Qwen 3.5 122B', provider: 'NVIDIA', model: 'qwen/qwen3.5-122b-a10b' },
    ],
  });
});

// Comprehensive health check with AI provider status
app.get('/api/health/detailed', async (c) => {
  const health: any = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    services: {
      database: 'unknown',
      ai: {
        primary: { status: 'unknown', provider: 'IFM K2-Horizon' },
        fallback: { status: 'unknown', provider: 'NVIDIA' },
      },
    },
  };

  // Check database
  try {
    db.query('SELECT 1');
    health.services.database = 'healthy';
  } catch (e) {
    health.services.database = 'unhealthy';
    health.status = 'degraded';
  }

  // Check AI providers (quick ping with minimal tokens)
  const checkAI = async (url: string, key: string, model: string, name: string) => {
    try {
      const res = await fetch(`${url}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${key}`,
        },
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content: 'ping' }],
          max_tokens: 5,
        }),
        signal: AbortSignal.timeout(10000), // 10 second timeout
      });
      return { status: res.ok ? 'healthy' : 'unhealthy', statusCode: res.status };
    } catch (e: any) {
      return { status: 'unhealthy', error: e.message };
    }
  };

  // Check primary AI (IFM K2-Horizon)
  if (process.env.AI_API_KEY && process.env.AI_BASE_URL && process.env.AI_MODEL) {
    health.services.ai.primary = await checkAI(
      process.env.AI_BASE_URL,
      process.env.AI_API_KEY,
      process.env.AI_MODEL,
      'IFM-K2-Horizon'
    );
  } else {
    health.services.ai.primary = { status: 'not_configured' };
  }

  // Check fallback AI (NVIDIA)
  if (process.env.NVIDIA_API_KEY) {
    health.services.ai.fallback = await checkAI(
      process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1',
      process.env.NVIDIA_API_KEY,
      process.env.NVIDIA_MODEL || 'moonshotai/kimi-k2.5',
      'NVIDIA'
    );
  } else {
    health.services.ai.fallback = { status: 'not_configured' };
  }

  // Set overall status based on AI availability
  if (health.services.ai.primary.status !== 'healthy' && health.services.ai.fallback.status !== 'healthy') {
    health.status = 'degraded';
  }

  return c.json(health);
});

// ==================== AI PROXY ====================

const AI_API_KEY = process.env.AI_API_KEY || '';
const AI_BASE_URL = process.env.AI_BASE_URL || '';
const AI_MODEL = process.env.AI_MODEL || '';

// Normalize messages for providers that don't support all roles / require extra fields
function normalizeMessagesForProvider(messages: any[], providerName: string): any[] {
  // IFM/K2-Horizon multi-turn: assistant history messages must include reasoning_content
  if (providerName === 'IFM-K2-Horizon') {
    return messages.map((msg: any) =>
      msg.role === 'assistant' && msg.reasoning_content === undefined
        ? { ...msg, reasoning_content: '' }
        : msg
    );
  }

  // Some NVIDIA models don't support 'system' role - convert to user message
  if (providerName === 'NVIDIA-Fallback') {
    const normalized: any[] = [];
    for (let i = 0; i < messages.length; i++) {
      const msg = messages[i];
      if (msg.role === 'system') {
        // Prepend system content to first user message
        const firstUserIdx = messages.findIndex((m: any) => m.role === 'user');
        if (firstUserIdx === 0 && i === 0) {
          normalized.push({ role: 'user', content: `[System: ${msg.content}]\n\n${messages[firstUserIdx].content}` });
        } else {
          normalized.push({ role: 'user', content: msg.content });
        }
      } else if (msg.role === 'assistant') {
        normalized.push({ role: 'assistant', content: msg.content });
      } else if (msg.role === 'user') {
        // if we merged system into first user above, skip duplicating first user
        if (messages[0]?.role === 'system' && i === 0) continue;
        normalized.push({ role: 'user', content: msg.content });
      }
    }
    return normalized.length > 0 ? normalized : messages;
  }
  return messages;
}

// Proxy AI chat completions — keeps the API key server-side
// WITH FALLBACK SUPPORT AND SMART RETRY
app.post('/api/ai/chat', authMiddleware, async (c) => {
  const body = await c.req.json();
  const { messages, max_tokens, temperature, model } = body;

  if (!messages || !Array.isArray(messages)) {
    return c.json({ error: 'messages array is required' }, 400);
  }

  // Try providers in order: IFM K2-Horizon -> NVIDIA -> Local-Ollama (if enabled)
  const ollamaModel = (process.env.LOCAL_MODEL || '').trim();
  const ollamaBaseUrl = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
  const ollamaNumCtx = parseInt(process.env.OLLAMA_NUM_CTX || '16384', 10);

  const providers = [
    {
      name: 'IFM-K2-Horizon',
      apiKey: process.env.AI_API_KEY,
      baseUrl: process.env.AI_BASE_URL || 'https://api.ifm.ai/v1',
      model: process.env.AI_MODEL || 'IFM/K2-Horizon-375B-A23B',
      timeout: 45000,
    },
    {
      name: 'NVIDIA',
      apiKey: process.env.NVIDIA_API_KEY,
      baseUrl: process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1',
      model: process.env.NVIDIA_MODEL || 'moonshotai/kimi-k2.5',
      timeout: 60000,
    },
    {
      name: 'Local-Ollama',
      enabled: !!ollamaModel,
      baseUrl: ollamaBaseUrl,
      model: ollamaModel,
      numCtx: ollamaNumCtx,
      timeout: 180000,
    },
  ];

  const errors: string[] = [];

  for (const provider of providers) {
    // Local-Ollama is gated on `enabled`; other providers skip without apiKey/baseUrl.
    if (provider.name === 'Local-Ollama') {
      if (!(provider as any).enabled) continue;
      try {
        const res = await fetch(`${(provider as any).baseUrl}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: (provider as any).model,
            messages,
            stream: false,
            keep_alive: 3600,
            options: { num_ctx: (provider as any).numCtx },
          }),
          signal: AbortSignal.timeout((provider as any).timeout),
        });
        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          errors.push(`${provider.name}: ${res.status} - ${errText.slice(0, 200)}`);
          console.error(`[AI] ${provider.name} error (${res.status}):`, errText.slice(0, 200));
          continue;
        }
        const data = await res.json();
        const content = String(data.message?.content || '').trim();
        if (!content) {
          errors.push(`${provider.name}: empty response`);
          continue;
        }
        return c.json({
          id: `chat-${Date.now()}`,
          object: 'chat.completion',
          created: Math.floor(Date.now() / 1000),
          model: provider.name,
          choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }],
          _provider: provider.name,
        });
      } catch (err: any) {
        errors.push(`${provider.name}: ${err.message}`);
        console.error(`[AI] ${provider.name} exception:`, err.message);
      }
      continue;
    }

    if (!provider.apiKey || !provider.baseUrl) {
      console.log(`[AI] Skipping ${provider.name}: missing config`);
      continue;
    }

    // Retry logic for transient errors
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        console.log(`[AI] Trying provider: ${provider.name} (attempt ${attempt})`);
        
        const normalizedMessages = normalizeMessagesForProvider(messages, provider.name);
        
        const res = await fetch(`${provider.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${provider.apiKey}`,
          },
          body: JSON.stringify({
            model: model || provider.model,
            messages: normalizedMessages,
            max_tokens: max_tokens || 2048,
            temperature: temperature ?? 0.7,
          }),
          signal: AbortSignal.timeout(provider.timeout),
        });

        if (!res.ok) {
          const errText = await res.text().catch(() => 'Unknown error');
          const errJson = errText.startsWith('{') ? JSON.parse(errText) : null;
          const errMsg = errJson?.error?.message || errText.slice(0, 200);
          
          // Retry on server errors (500, 502, 503, 504)
          if (res.status >= 500 && attempt < 2) {
            console.error(`[AI] ${provider.name} error (${res.status}): ${errMsg} - retrying...`);
            await new Promise(r => setTimeout(r, 2000)); // Wait 2s before retry
            continue;
          }
          
          errors.push(`${provider.name}: ${res.status} - ${errMsg}`);
          console.error(`[AI] ${provider.name} error (${res.status}):`, errMsg);
          break; // Try next provider
        }

        const data = await res.json();
        console.log(`[AI] Success with provider: ${provider.name}`);
        return c.json({ ...data, _provider: provider.name });
      } catch (err: any) {
        // Retry on timeout
        if (err.name === 'TimeoutError' || err.message?.includes('timeout')) {
          if (attempt < 2) {
            console.error(`[AI] ${provider.name} timeout - retrying...`);
            await new Promise(r => setTimeout(r, 2000));
            continue;
          }
          errors.push(`${provider.name}: timeout after ${provider.timeout}ms`);
        } else {
          errors.push(`${provider.name}: ${err.message}`);
          console.error(`[AI] ${provider.name} exception:`, err.message);
        }
        break; // Try next provider
      }
    }
  }

  // All providers failed
  return c.json({
    error: 'All AI providers failed',
    details: errors,
    fallback: 'Try again in a few moments - servers may be temporarily busy',
  }, 500);
});

// Legacy function-based AI routes — proxy to the AI provider
app.post('/api/ai/:function', authMiddleware, async (c) => {
  // Allow Jev/Ollama decisions without external API key
  const fn = c.req.param('function');
  if (fn !== 'jev' && (!AI_API_KEY || !AI_BASE_URL)) {
    return c.json({ error: 'AI provider not configured' }, 500);
  }

  const body = await c.req.json();

  const prompts: Record<string, { messages: any[]; temperature?: number }> = {
    'ai-autocomplete': {
      messages: [
        { role: 'system', content: 'You are a screenplay writing assistant. Continue the screenplay naturally. Return ONLY the continuation text.' },
        { role: 'user', content: `Context:\n${(body.blocks || []).slice(Math.max(0, (body.currentBlockIndex || 0) - 5), (body.currentBlockIndex || 0) + 1).map((b: any) => `[${b.type.toUpperCase()}] ${b.content}`).join('\n')}\n\nContinue:` },
      ],
      temperature: 0.7,
    },
    'ai-character-chat': {
      messages: [
        { role: 'system', content: `You are ${body.characterName || 'a character'} from a screenplay. Stay in character. Reference lines:\n${(body.characterDialogue || []).slice(0, 10).join('\n')}` },
        ...(body.conversationHistory || []).map((m: any) => ({ role: m.role, content: m.content })),
        { role: 'user', content: body.userMessage || '' },
      ],
      temperature: 0.8,
    },
    'ai-dialogue-feedback': {
      messages: [
        { role: 'system', content: 'Analyze dialogue quality. Return JSON: {"overall_score": 1-10, "feedback": [{"category": string, "score": 1-10, "comment": string}]}. Categories: Authenticity, Subtext, Character Voice, Pacing, Conflict. Return ONLY valid JSON.' },
        { role: 'user', content: `Character: ${body.characterName}\nDialogue: "${body.dialogue}"\nContext:\n${(body.surroundingBlocks || []).map((b: any) => `[${b.type}] ${b.content}`).join('\n')}` },
      ],
      temperature: 0.3,
    },
  };

  const prompt = prompts[fn];
  if (!prompt) {
    return c.json({ error: `Unknown AI function: ${fn}` }, 404);
  }

  try {
    const res = await fetch(`${AI_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${AI_API_KEY}` },
      body: JSON.stringify({ model: AI_MODEL, messages: prompt.messages, max_tokens: 2048, temperature: prompt.temperature ?? 0.7 }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return c.json({ error: `AI provider error (${res.status})`, details: errText }, res.status as any);
    }

    const data = await res.json();
    const content = data.choices?.[0]?.message?.content || '';

    // Format response based on function type
    if (fn === 'ai-autocomplete') return c.json({ suggestion: content.trim() });
    if (fn === 'ai-character-chat') return c.json({ response: content.trim() });
    if (fn === 'jev') {
      const question = body.question || '';
      const context = body.context || body.state || '';
      // Use Ollama for structured decision
      const res = await fetch('http://localhost:11434/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: process.env.LOCAL_MODEL || 'qwen3:4b',
          messages: [
            { role: 'system', content: 'You are Jev, a decision-aiding expert. Analyze the user\'s question about their screenplay/script and respond with a structured JSON decision. Be analytical and objective.' },
            { role: 'user', content: `Context: ${context}\n\nQuestion: ${question}\n\nRespond with ONLY valid JSON in this exact format: {"answer": true/false, "confidence": 0.0-1.0, "reason": "brief explanation"}. Do not include any other text.` },
          ],
          stream: false,
        }),
      });
      if (!res.ok) return c.json({ error: 'Ollama request failed' }, res.status as any);
      const data = await res.json();
      const content = data.message?.content || '{}';
      try {
        const jsonMatch = content.match(/\{[^}]+\}/);
        const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : '{}');
        return c.json({ answers: [parsed], usage: null });
      } catch {
        return c.json({ answers: [{ answer: false, confidence: 0.5, reason: content.substring(0, 200) }], usage: null });
      }
    }
    return c.json(data);
  } catch (err: any) {
    return c.json({ error: err.message || 'AI request failed' }, 500);
  }
});

// ==================== STORYBOARD GENERATION ====================

// Storyboard generation endpoint - Comprehensive AI Video Production Engine
app.post('/api/storyboard/generate', authMiddleware, async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const { scriptBlocks, scriptTitle, scriptId, config } = body;

  // Fast pre-validation (same as before): script lookup when only scriptId given
  let blocks = scriptBlocks;
  let title = scriptTitle;
  if (scriptId && (!blocks || blocks.length === 0)) {
    const scriptStmt = db.query('SELECT content, title FROM scripts WHERE id = ?');
    const script = scriptStmt.get(scriptId) as any;
    if (!script) {
      return c.json({ error: 'Script not found' }, 404);
    }
    try {
      blocks = JSON.parse(script.content);
      title = script.title;
    } catch (e) {
      return c.json({ error: 'Invalid script content' }, 400);
    }
  }
  if (!blocks || !Array.isArray(blocks) || blocks.length === 0) {
    return c.json({ error: 'Script blocks required' }, 400);
  }

  // Plan-limit check happens inside the worker/core; pre-check here for instant 403
  const limit = canUseFeature(user.userId, 'scene_generation');
  if (!limit.allowed) {
    return c.json({ error: limit.reason || 'Scene generation limit reached. Upgrade your plan to continue.', code: 'PLAN_LIMIT', upgradeUrl: '/pricing' }, 403);
  }

  const job = registerJob(user.userId, 'storyboard');

  // Async path: publish to NATS worker, return job handle immediately
  if (await busAvailable()) {
    await publishJob('scriptflow.storyboard.request', {
      jobId: job.id,
      userId: user.userId,
      job: { scriptId, scriptBlocks: blocks, scriptTitle: title, config, userId: user.userId },
    });
    return c.json({
      jobId: job.id,
      async: true,
      status: 'queued',
      pollUrl: `/api/jobs/${job.id}`,
      streamUrl: `/api/jobs/${job.id}/stream`,
    });
  }

  // Sync fallback: NATS bus unreachable - run inline (old behavior)
  try {
    const output = await runStoryboardCore(
      { scriptId, scriptBlocks: blocks, scriptTitle: title, config, userId: user.userId, jobId: job.id },
      () => {} // no progress reporting in sync mode
    );
    job.status = 'complete';
    job.result = output;
    return c.json(output);
  } catch (err: any) {
    job.status = 'error';
    job.error = { message: err.message, httpStatus: err.status };
    console.error('[Storyboard] sync fallback error:', err);
    const status = err.status || 500;
    return c.json({
      error: err.message || 'Storyboard generation failed',
      details: err.details,
      preview: err.preview,
      jobId: job.id,
      async: false,
    }, status as any);
  }
});

// Job status + live progress (SSE) for async work
app.get('/api/jobs/:id', authMiddleware, (c) => {
  const user = c.get('user');
  const job = getJob(c.req.param('id'));
  if (!job) {
    return c.json({ error: 'Job not found' }, 404);
  }
  if (job.userId !== user.userId) {
    return c.json({ error: 'Permission denied' }, 403);
  }
  return c.json(jobSnapshot(job));
});

app.get('/api/jobs/:id/stream', authMiddleware, async (c) => {
  const user = c.get('user');
  const job = getJob(c.req.param('id'));
  if (!job) {
    return c.json({ error: 'Job not found' }, 404);
  }
  if (job.userId !== user.userId) {
    return c.json({ error: 'Permission denied' }, 403);
  }

  c.header('Content-Type', 'text/event-stream');
  c.header('Cache-Control', 'no-cache');
  c.header('Connection', 'keep-alive');
  c.header('X-Accel-Buffering', 'no');

  const { stream, close } = c.stream();

  const send = (evt: string, data: unknown) => {
    stream.write(`event: ${evt}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  send('snapshot', jobSnapshot(job));

  const finished = new Set<string>();
  const unsub = onJobEvent(job.id, (evt) => {
    send(evt.kind, evt.data);
    if (evt.kind === 'result') {
      finished.add(job.id);
    }
  });
  const heartbeat = setInterval(() => send('heartbeat', { ts: new Date().toISOString() }), 15000);

  // Close when client disconnects or job is terminal
  const timer = setInterval(() => {
    const snap = jobSnapshot(job);
    if (snap.status === 'complete' || snap.status === 'error') {
      clearInterval(timer);
      clearInterval(heartbeat);
      unsub();
      send('done', snap);
      close();
    }
  }, 2000);
});
;

// Storyboard summary for dashboard
app.get('/api/storyboard/summary', authMiddleware, (c) => {
  const user = c.get('user');

  db.run(`
    CREATE TABLE IF NOT EXISTS storyboards (
      id TEXT PRIMARY KEY,
      script_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      data TEXT NOT NULL,
      aspect_ratio TEXT DEFAULT '2.39:1',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (script_id) REFERENCES scripts(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  const summaryStmt = db.query(`
    SELECT
      s.id as script_id,
      s.title,
      s.genre,
      COUNT(sb.id) as storyboard_count,
      MAX(sb.created_at) as last_generated_at
    FROM scripts s
    LEFT JOIN storyboards sb ON s.id = sb.script_id
    WHERE s.user_id = :uid
       OR EXISTS (
         SELECT 1 FROM script_collaborators sc
         WHERE sc.script_id = s.id AND sc.user_id = :uid
       )
    GROUP BY s.id
    ORDER BY last_generated_at DESC
  `);

  const rows = summaryStmt.all(user.userId);
  return c.json(rows);
});

// Get saved storyboards for a script
app.get('/api/storyboard/:scriptId', authMiddleware, (c) => {
  const user = c.get('user');
  const scriptId = c.req.param('scriptId');

  // Check permission
  const checkStmt = db.query('SELECT user_id FROM scripts WHERE id = ?');
  const script = checkStmt.get(scriptId) as any;
  if (!script) {
    return c.json({ error: 'Not found' }, 404);
  }

  if (script.user_id !== user.userId) {
    const collabStmt = db.query('SELECT id FROM script_collaborators WHERE script_id = ? AND user_id = ?');
    const collab = collabStmt.get(scriptId, user.userId);
    if (!collab) {
      return c.json({ error: 'Not found' }, 404);
    }
  }

  try {
    const stmt = db.query('SELECT * FROM storyboards WHERE script_id = ? ORDER BY created_at DESC');
    const storyboards = stmt.all(scriptId);
    return c.json(storyboards.map((s: any) => ({
      ...s,
      data: JSON.parse(s.data)
    })));
  } catch {
    return c.json([]);
  }
});

// Regenerate a single shot image (Agnes only)
app.post('/api/storyboard/regenerate-image', authMiddleware, async (c) => {
  const user = c.get('user');
  const { shotId, prompt, aspectRatio } = await c.req.json();

  if (!shotId || !prompt) {
    return c.json({ error: 'shotId and prompt are required' }, 400);
  }

  const AGNES_API_KEY = process.env.AGNES_API_KEY || '';
  const AGNES_BASE_URL = (process.env.AGNES_BASE_URL || 'https://apihub.agnes-ai.com/v1').replace(/\/$/, '');
  const AGNES_IMAGE_MODEL = process.env.AGNES_IMAGE_MODEL || process.env.IMAGE_MODEL_NAME || process.env.agnes_image_model || 'agnes-image-2.5-flash';

  const size = aspectRatio === '16:9' ? '1792x1024' : aspectRatio === '1:1' ? '1024x1024' : '1792x1024';
  const placeholder = `https://placehold.co/${size.replace('x', 'x')}/1a1a2e/ffffff?text=Shot+${encodeURIComponent(String(shotId))}`;

  if (!AGNES_API_KEY) {
    return c.json({ error: 'AGNES_API_KEY not configured' }, 500);
  }

  try {
    const res = await fetch(`${AGNES_BASE_URL}/images/generations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${AGNES_API_KEY}`,
      },
      body: JSON.stringify({
        model: AGNES_IMAGE_MODEL,
        prompt,
        n: 1,
        size,
        response_format: 'url',
      }),
      signal: AbortSignal.timeout(90000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.error('[Image Gen] Agnes error:', res.status, errText);
      return c.json({ shotId, imageUrl: placeholder, prompt, note: `Agnes image generation failed (${res.status}): ${errText.slice(0, 300)}` });
    }

    const data = await res.json();
    const imageUrl = data?.data?.[0]?.url || data?.data?.[0]?.b64_json || data?.url || data?.image_url;
    if (!imageUrl) {
      return c.json({ shotId, imageUrl: placeholder, prompt, note: 'Agnes returned no image URL' });
    }
    const finalUrl = typeof imageUrl === 'string' && !imageUrl.startsWith('http') && !imageUrl.startsWith('data:')
      ? `data:image/png;base64,${imageUrl}`
      : imageUrl;
    return c.json({ shotId, prompt, provider: 'agnes', imageUrl: finalUrl });
  } catch (err: any) {
    console.error('[Image Gen] Error:', err?.message || err);
    return c.json({
      shotId,
      imageUrl: placeholder,
      prompt,
      note: `Agnes image generation error: ${err?.message || 'unknown error'}`,
    });
  }
});

// Generate/regenerate a storyboard shot video using Agnes (async job polling)
app.post('/api/storyboard/regenerate-video', authMiddleware, async (c) => {
  const { shotId, prompt, imageUrl, aspectRatio, seconds, size } = await c.req.json();

  if (!shotId || !prompt) {
    return c.json({ error: 'shotId and prompt are required' }, 400);
  }

  const AGNES_API_KEY = process.env.AGNES_API_KEY || '';
  const AGNES_BASE_URL = (process.env.AGNES_BASE_URL || 'https://apihub.agnes-ai.com/v1').replace(/\/$/, '');
  const AGNES_VIDEO_MODEL = process.env.AGNES_VIDEO_MODEL || process.env.VIDEO_MODEL_NAME || process.env.agnes_video_model || 'agnes-video-2.5-flash';

  if (!AGNES_API_KEY) {
    return c.json({ error: 'AGNES_API_KEY not configured' }, 500);
  }

  const reqAspect = aspectRatio === '9:16' ? '9:16' : aspectRatio === '1:1' ? '1:1' : '16:9';
  const reqSeconds = String(seconds || '5');
  const reqSize = String(size || '720P');

  const body: any = {
    model: AGNES_VIDEO_MODEL,
    prompt,
    seconds: reqSeconds,
    mode: imageUrl ? 'image' : 'text',
    size: reqSize,
    aspect_ratio: reqAspect,
  };
  if (imageUrl) {
    body.image_url = imageUrl;
    body.image = imageUrl;
  }

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${AGNES_API_KEY}`,
  };

  const extractVideoUrl = (obj: any): string | null => {
    if (!obj || typeof obj !== 'object') return null;
    const direct = obj.video_url || obj.videoUrl || obj.url || obj.output_url || obj.result_url;
    if (typeof direct === 'string' && (direct.startsWith('http') || direct.startsWith('data:'))) return direct;
    const data = obj.data;
    if (Array.isArray(data) && data[0]) {
      const v = data[0].video_url || data[0].videoUrl || data[0].url || data[0].b64_json;
      if (typeof v === 'string') return v.startsWith('http') || v.startsWith('data:') ? v : `data:video/mp4;base64,${v}`;
    }
    if (data && typeof data === 'object') {
      const v = data.video_url || data.videoUrl || data.url;
      if (typeof v === 'string') return v;
    }
    if (typeof obj.output === 'string' && obj.output.startsWith('http')) return obj.output;
    if (Array.isArray(obj.output) && typeof obj.output[0] === 'string') return obj.output[0];
    return null;
  };

  const extractJobId = (obj: any): string | null => {
    if (!obj || typeof obj !== 'object') return null;
    return obj.id || obj.job_id || obj.task_id || obj.request_id || obj.data?.id || obj.data?.task_id || null;
  };

  const extractStatus = (obj: any): string => {
    const s = (obj?.status || obj?.state || obj?.data?.status || obj?.data?.state || '').toString().toLowerCase();
    return s;
  };

  try {
    const createRes = await fetch(`${AGNES_BASE_URL}/videos`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    });

    const createText = await createRes.text();
    let createData: any = {};
    try { createData = JSON.parse(createText); } catch { createData = { raw: createText }; }

    if (!createRes.ok) {
      console.error('[Video Gen] Agnes create error:', createRes.status, createText.slice(0, 400));
      return c.json({ error: 'Agnes video generation failed', detail: createData?.error || createText.slice(0, 300) }, 502);
    }

    let videoUrl = extractVideoUrl(createData);
    if (videoUrl) {
      return c.json({ shotId, videoUrl, provider: 'agnes', model: AGNES_VIDEO_MODEL });
    }

    const jobId = extractJobId(createData);
    if (!jobId) {
      console.error('[Video Gen] Agnes response missing videoUrl/jobId:', createText.slice(0, 400));
      return c.json({ error: 'Agnes did not return a video URL or job ID', detail: createData }, 502);
    }

    // Poll for completion
    const pollUrls = [
      `${AGNES_BASE_URL}/videos/${encodeURIComponent(jobId)}`,
      `${AGNES_BASE_URL}/video/${encodeURIComponent(jobId)}`,
      `${AGNES_BASE_URL}/tasks/${encodeURIComponent(jobId)}`,
    ];

    let lastStatus = extractStatus(createData) || 'queued';
    for (let i = 0; i < 60; i++) {
      await new Promise((r) => setTimeout(r, 3000));

      let pollData: any = null;
      let pollOk = false;
      let pollStatusCode = 0;
      for (const url of pollUrls) {
        try {
          const pollRes = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });
          pollStatusCode = pollRes.status;
          const txt = await pollRes.text();
          try { pollData = JSON.parse(txt); } catch { pollData = { raw: txt }; }
          if (pollRes.ok) { pollOk = true; break; }
          // try next URL on 404
          if (pollRes.status !== 404) break;
        } catch {
          // try next poll URL
        }
      }

      if (!pollOk || !pollData) {
        if (pollStatusCode === 404) continue;
        continue;
      }

      videoUrl = extractVideoUrl(pollData);
      if (videoUrl) {
        return c.json({ shotId, videoUrl, provider: 'agnes', model: AGNES_VIDEO_MODEL, jobId });
      }

      lastStatus = extractStatus(pollData) || lastStatus;
      if (['failed', 'error', 'cancelled', 'canceled'].includes(lastStatus)) {
        return c.json({ error: 'Agnes video generation failed', status: lastStatus, detail: pollData }, 502);
      }
      if (['completed', 'succeeded', 'success', 'done'].includes(lastStatus)) {
        // completed but no URL found
        console.error('[Video Gen] Agnes completed without URL:', JSON.stringify(pollData).slice(0, 400));
        break;
      }
    }

    return c.json({ error: 'Agnes video generation timed out', status: lastStatus, jobId }, 504);
  } catch (err: any) {
    console.error('[Video Gen] Error:', err?.message || err);
    return c.json({ error: 'Video generation error', detail: err?.message || String(err) }, 500);
  }
});

// ==================== ADMIN ROUTES ====================

// Get all users (admin only)
app.get('/api/admin/users', adminMiddleware, (c) => {
  return c.json(getAllUsers());
});

// Get all scripts (admin only)
app.get('/api/admin/scripts', adminMiddleware, (c) => {
  return c.json(getAllScripts());
});

// Get stats (admin only)
app.get('/api/admin/stats', adminMiddleware, (c) => {
  return c.json(getStats());
});

// Get waitlist (admin only)
app.get('/api/admin/waitlist', adminMiddleware, (c) => {
  return c.json(getWaitlist());
});

// Add waitlist entry (admin only)
app.post('/api/admin/waitlist', adminMiddleware, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const email = String(body?.email || '').trim().toLowerCase();
  const name = String(body?.name || '').trim();
  if (!email) return c.json({ error: 'Email required' }, 400);
  const result = addWaitlistEntry(email, name, 'manual_admin');
  return c.json(result);
});

// Reinvite waitlist entry (admin only): sends template email, marks invited
app.post('/api/admin/waitlist/:id/reinvite', adminMiddleware, async (c) => {
  const id = Number(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid id' }, 400);
  const row = db.query('SELECT id, email, name, invited FROM waitlist WHERE id = ?').get(id) as any;
  if (!row) return c.json({ error: 'Waitlist entry not found' }, 404);
  const origin = c.req.header('origin') || 'https://www.skriptflo.com';
  const result = await sendWaitlistInviteEmail(row.email, row.name, origin);
  if (!result.success) return c.json({ error: result.error || 'Failed to send invite' }, 502);
  db.query('UPDATE waitlist SET invited = 1 WHERE id = ?').run(id);
  try {
    db.query("INSERT INTO email_log (user_id, type, subject, sent_at) VALUES (?, 'waitlist_invite', ?, CURRENT_TIMESTAMP)")
      .run(row.email, 'Your ScriptFlow invitation is ready');
  } catch {}
  return c.json({ ok: true, email: row.email });
});

// Mark waitlist invited (admin only)
app.post('/api/admin/waitlist/:id/invited', adminMiddleware, (c) => {
  const id = Number(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid id' }, 400);
  return c.json(markWaitlistInvited(id));
});

// Execute query (admin only)
app.post('/api/admin/query', adminMiddleware, async (c) => {
  try {
    const { sql, params } = await c.req.json();
    const raw = String(sql || '').trim();
    if (!/^select\b/i.test(raw)) {
      return c.json({ error: 'Only SELECT queries are allowed' }, 400);
    }
    // Block multi-statement injection and comments
    if (/;\s*\S/.test(raw) || /--|\/\*/.test(raw)) {
      return c.json({ error: 'Multiple statements and comments are not allowed' }, 400);
    }
    const results = executeQuery(raw + ' LIMIT 1000', Array.isArray(params) ? params : []);
    return c.json({ results });
  } catch (err: any) {
    return c.json({ error: err.message }, 400);
  }
});

// Toggle admin flag (admin only)
app.post('/api/admin/users/:id/admin', adminMiddleware, async (c) => {
  const id = c.req.param('id');
  const me = c.get('user') as { userId: string };
  if (id === me.userId) return c.json({ error: 'You cannot change your own admin status' }, 400);
  const body = await c.req.json().catch(() => ({}));
  const isAdminValue = Boolean(body?.is_admin);
  return c.json(setUserAdmin(id, isAdminValue));
});

// Delete user (admin only)
app.delete('/api/admin/users/:id', adminMiddleware, (c) => {
  const id = c.req.param('id');
  deleteUser(id);
  return c.json({ success: true });
});

// Delete script (admin only)
app.delete('/api/admin/scripts/:id', adminMiddleware, (c) => {
  const id = c.req.param('id');
  deleteScript(id);
  return c.json({ success: true });
});

// ==================== TELEGRAM WEBHOOK ====================

app.post('/api/telegram/webhook', async (c) => {
  try {
    const body = await c.req.json();
    const result = await handleTelegramWebhook(body, db);
    return c.json(result);
  } catch (error: any) {
    console.error('Telegram webhook error:', error);
    return c.json({ ok: false, error: error.message }, 500);
  }
});

// Get Telegram link status for current user
app.get('/api/telegram/status', authMiddleware, (c) => {
  const user = c.get('user');
  
  const stmt = db.query('SELECT tl.*, tl.username FROM telegram_links tl WHERE tl.user_id = ?');
  const link = stmt.get(user.userId) as any;
  
  if (!link || link.user_id.startsWith('PENDING_')) {
    return c.json({ linked: false });
  }
  
  return c.json({ 
    linked: true, 
    username: link.username || null,
    telegramId: link.telegram_id 
  });
});

// Verify Telegram link code
app.post('/api/telegram/verify', authMiddleware, async (c) => {
  const user = c.get('user');
  const { code } = await c.req.json();
  
  if (!code || typeof code !== 'string') {
    return c.json({ error: 'Code is required' }, 400);
  }
  
  const codeUpper = code.toUpperCase().trim();
  
  // Find pending link with this code
  const stmt = db.query("SELECT * FROM telegram_links WHERE user_id = ?");
  const pendingLinks = stmt.all('PENDING_' + codeUpper) as any[];
  
  if (pendingLinks.length === 0) {
    return c.json({ error: 'Invalid or expired link code' }, 400);
  }
  
  const pendingLink = pendingLinks[0];
  
  // Update the link with the actual user ID
  db.run('UPDATE telegram_links SET user_id = ? WHERE telegram_id = ?', [user.userId, pendingLink.telegram_id]);
  
  // Clean up any other pending links for this user
  db.run("DELETE FROM telegram_links WHERE user_id LIKE 'PENDING_%' AND telegram_id != ?", [pendingLink.telegram_id]);
  
  return c.json({ 
    success: true, 
    message: 'Telegram account linked successfully',
    username: pendingLink.username 
  });
});

// Unlink Telegram account
app.post('/api/telegram/unlink', authMiddleware, async (c) => {
  const user = c.get('user');
  
  const stmt = db.query('SELECT * FROM telegram_links WHERE user_id = ?');
  const link = stmt.get(user.userId) as any;
  
  if (!link) {
    return c.json({ error: 'No Telegram account linked' }, 400);
  }
  
  db.run('DELETE FROM telegram_links WHERE user_id = ?', [user.userId]);
  db.run('DELETE FROM telegram_sessions WHERE telegram_id = ?', [link.telegram_id]);
  db.run('DELETE FROM telegram_conversations WHERE telegram_id = ?', [link.telegram_id]);
  
  return c.json({ 
    success: true, 
    message: 'Telegram account unlinked successfully' 
  });
});

// ==================== PAYMENT ROUTES ====================

// Get all subscription plans (public)
app.get('/api/payments/plans', (c) => {
  try {
    const plans = getPlans();
    return c.json(plans);
  } catch (error: any) {
    console.error('Error fetching plans:', error);
    return c.json({ error: 'Failed to fetch plans' }, 500);
  }
});

// Get current user's subscription
app.get('/api/payments/subscription', authMiddleware, (c) => {
  const user = c.get('user');
  try {
    const result = getUserSubscription(user.userId);
    return c.json(result);
  } catch (error: any) {
    console.error('Error fetching subscription:', error);
    return c.json({ error: 'Failed to fetch subscription' }, 500);
  }
});

// Initiate payment for a plan
app.post('/api/payments/initiate', authMiddleware, async (c) => {
  try {
  const user = c.get('user');
  const { planId, billingCycle = 'monthly', currency = 'MWK' } = await c.req.json();

  if (!planId) {
    return c.json({ error: 'Plan ID is required' }, 400);
  }

  // Get plan details
  const plan = db.query('SELECT * FROM subscription_plans WHERE id = ? AND is_active = 1').get(planId) as any;
  if (!plan) {
    return c.json({ error: 'Invalid or inactive plan' }, 400);
  }

  // Check if user already has an active subscription for this plan
  const existingSub = db.query(
    "SELECT * FROM subscriptions WHERE user_id = ? AND plan_id = ? AND status = 'active'"
  ).get(user.userId, planId) as any;
  
  if (existingSub) {
    return c.json({ error: 'You already have an active subscription for this plan' }, 400);
  }

  const amount = currency === 'USD' ? (plan.price_monthly_usd || 0) : (plan.price_monthly_mwk || 0);
  
  if (amount === 0) {
    // Free plan - activate directly
    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setFullYear(periodEnd.getFullYear() + 100); // Free forever
    
    const subId = `sub_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    db.run(
      'INSERT INTO subscriptions (id, user_id, plan_id, status, current_period_start, current_period_end) VALUES (?, ?, ?, ?, ?, ?)',
      [subId, user.userId, 'free', 'active', now.toISOString(), periodEnd.toISOString()]
    );
    
    return c.json({ success: true, plan: 'free', message: 'Free plan activated' });
  }

  // Get user details for payment
  const userStmt = db.query('SELECT email FROM users WHERE id = ?').get(user.userId) as any;
  const email = userStmt?.email || user.email;

  // Initiate PayChangu payment
  const result = await initiatePayment({
    userId: user.userId,
    email,
    planId,
    billingCycle,
    currency,
  });

  if (result.error) {
    return c.json({ error: result.error }, 400);
  }

  return c.json({
    success: true,
    checkoutUrl: result.checkout_url,
    checkout_url: result.checkout_url,
    txRef: result.tx_ref,
  });
} catch (error) {
  console.error('Payment initiation error:', error);
  return c.json({ error: 'Internal server error', details: error?.message }, 500);
}
});

// Verify payment status
app.get('/api/payments/verify/:txRef', authMiddleware, async (c) => {
  const user = c.get('user');
  const txRef = c.req.param('txRef');

  // Get payment from database
  const payment = db.query('SELECT * FROM payments WHERE tx_ref = ? AND user_id = ?').get(txRef, user.userId) as any;
  if (!payment) {
    return c.json({ error: 'Payment not found' }, 404);
  }

  // If already successful, return status
  if (payment.status === 'success') {
    return c.json({ status: 'success', planId: payment.plan_id });
  }

  // Verify with PayChangu
  const result = await verifyTransaction(txRef);
  
  if (result.success && result.status === 'success') {
    // Update payment and activate subscription
    handleSuccessfulPayment(txRef, { charge_id: result.amount, type: 'verification' });
    return c.json({ status: 'success', planId: payment.plan_id });
  }

  return c.json({ status: payment.status });
});

// PayChangu webhook handler
app.post('/api/payments/webhook', async (c) => {
  try {
    const payload = await c.req.text();
    const signature = c.req.header('Signature') || c.req.header('signature') || '';
    
    // Verify webhook signature
    if (!verifyWebhookSignature(signature, payload)) {
      console.error('Invalid webhook signature');
      return c.json({ error: 'Invalid signature' }, 400);
    }

    const data = JSON.parse(payload);
    console.log('Webhook received:', data.event_type, data.status);

    // Handle successful payment
    if (data.status === 'success' && (data.event_type === 'api.charge.payment' || data.reference)) {
      const txRef = data.reference;
      
      // Verify the payment exists in our database
      const payment = db.query('SELECT * FROM payments WHERE tx_ref = ?').get(txRef) as any;
      if (payment) {
        handleSuccessfulPayment(txRef, data);
      }
    }

    // Return 200 to acknowledge receipt
    return c.json({ received: true });
  } catch (error: any) {
    console.error('Webhook error:', error);
    return c.json({ error: 'Webhook processing failed' }, 500);
  }
});

// Get payment history for user
app.get('/api/payments/history', authMiddleware, (c) => {
  const user = c.get('user');
  
  try {
    const payments = db.query(`
      SELECT p.*, sp.name as plan_name 
      FROM payments p 
      LEFT JOIN subscription_plans sp ON p.plan_id = sp.id
      WHERE p.user_id = ? 
      ORDER BY p.created_at DESC
    `).all(user.userId);
    
    return c.json(payments);
  } catch (error: any) {
    console.error('Error fetching payment history:', error);
    return c.json({ error: 'Failed to fetch payment history' }, 500);
  }
});

// Cancel subscription
app.post('/api/payments/cancel', authMiddleware, (c) => {
  const user = c.get('user');
  
  try {
    // Set subscription to cancel at period end
    db.run(
      "UPDATE subscriptions SET cancel_at_period_end = 1, updated_at = ? WHERE user_id = ? AND status = 'active'",
      [new Date().toISOString(), user.userId]
    );
    
    return c.json({ success: true, message: 'Subscription will cancel at the end of the billing period' });
  } catch (error: any) {
    console.error('Error canceling subscription:', error);
    return c.json({ error: 'Failed to cancel subscription' }, 500);
  }
});

// Static file serving using Bun
const distDir = '/home/workspace/scriptflow/dist';
const contentTypeFor = (filePath: string) => {
  if (filePath.endsWith('.js') || filePath.endsWith('.mjs')) return 'application/javascript';
  if (filePath.endsWith('.css')) return 'text/css';
  if (filePath.endsWith('.wasm')) return 'application/wasm';
  if (filePath.endsWith('.svg')) return 'image/svg+xml';
  if (filePath.endsWith('.png')) return 'image/png';
  if (filePath.endsWith('.jpg') || filePath.endsWith('.jpeg')) return 'image/jpeg';
  if (filePath.endsWith('.webp')) return 'image/webp';
  if (filePath.endsWith('.ico')) return 'image/x-icon';
  if (filePath.endsWith('.json')) return 'application/json';
  if (filePath.endsWith('.txt')) return 'text/plain';
  if (filePath.endsWith('.xml')) return 'application/xml';
  if (filePath.endsWith('.map')) return 'application/json';
  return 'application/octet-stream';
};

app.use('/assets/*', async (c) => {
  const path = c.req.path.replace('/assets/', '');
  const filePath = `${distDir}/assets/${path}`;
  const file = Bun.file(filePath);
  if (await file.exists()) {
    return new Response(file, { headers: { 'Content-Type': contentTypeFor(filePath) } });
  }
  return c.text('Not Found', 404);
});

// Serve other static files from dist (screenshots, favicon, robots, etc.)
app.get('/', async (c) => {
  const file = Bun.file(`${distDir}/index.html`);
  if (await file.exists()) {
    return new Response(file, { headers: { 'Content-Type': 'text/html' } });
  }
  return c.text('Not found', 404);
});

app.get('*', async (c, next) => {
  const reqPath = c.req.path;
  if (reqPath.startsWith('/api')) return next();
  if (reqPath === '/' || reqPath === '') return c.notFound();

  const safePath = reqPath.replace(/^\/+/, '');
  if (safePath.includes('..')) return next();
  const filePath = `${distDir}/${safePath}`;
  const file = Bun.file(filePath);
  if (await file.exists()) {
    return new Response(file, { headers: { 'Content-Type': contentTypeFor(filePath) } });
  }
  const indexFile = Bun.file(`${distDir}/index.html`);
  if (await indexFile.exists()) {
    return new Response(indexFile, { headers: { 'Content-Type': 'text/html' } });
  }
  return c.notFound();
});

// Brainstorming endpoint for AI-assisted story ideation
app.post('/api/brainstorm', async (c) => {
  const body = await c.req.json();
  const { messages, action } = body;
  
  if (!messages || !Array.isArray(messages)) {
    return c.json({ error: 'Messages required' }, 400);
  }

  const AGNES_API_KEY = process.env.AGNES_API_KEY || '';
  const AGNES_BASE_URL = (process.env.AGNES_BASE_URL || 'https://apihub.agnes-ai.com/v1').replace(/\/$/, '');
  const AGNES_CHAT_MODEL = process.env.AGNES_CHAT_MODEL || process.env.AGNES_MODEL || 'agnes-3.0-flash';

  if (!AGNES_API_KEY) {
    return c.json({ error: 'Agnes AI not configured (set AGNES_API_KEY)' }, 500);
  }

  // Build conversation for brainstorming
  const systemPrompt = `You are a creative screenwriting assistant helping a user brainstorm a film idea. Your role is to:

1. Ask clarifying questions about genre, theme, characters, and setting
2. Help develop the story concept organically through conversation
3. Once you have enough information, provide a structured story concept including:
   - A compelling title
   - A logline (1-2 sentences)
   - Genre
   - Main characters (2-4 characters with brief descriptions)
   - Setting (time period and location)

When you feel you have enough information to form a complete concept, present it in a clear, formatted way and ask if they want to use it.

Be encouraging, creative, and help them explore ideas they might not have considered. Ask one or two questions at a time - don't overwhelm them.

If the user seems satisfied with an idea, output a JSON block at the end of your response like this:
\`\`\`json
{
  "title": "Title Here",
  "logline": "Brief description of the story",
  "genre": "Drama/Comedy/Thriller/etc",
  "characters": ["Character 1", "Character 2"],
  "setting": "Time and place"
}
\`\`\`

This signals that you have a complete concept ready for them to use.`;

  try {
    const res = await fetch(`${AGNES_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${AGNES_API_KEY}`,
      },
      body: JSON.stringify({
        model: AGNES_CHAT_MODEL,
        messages: [
          { role: 'system', content: systemPrompt },
          ...messages.map((m: any) => ({ role: m.role, content: m.content }))
        ],
        max_tokens: 1000,
        temperature: 0.85,
      }),
      signal: AbortSignal.timeout(120000),
    });

    if (!res.ok) {
      const err = await res.text();
      console.error('Brainstorm Agnes AI error:', err);
      return c.json({ error: 'AI request failed' }, 500);
    }

    const data = await res.json();
    let response = data.choices?.[0]?.message?.content || 'I apologize, I could not generate a response.';

    // Check if there's a JSON idea in the response
    let idea = null;
    const jsonMatch = response.match(/```json\n([\s\S]*?)\n```/);
    if (jsonMatch) {
      try {
        idea = JSON.parse(jsonMatch[1]);
        // Remove the JSON block from the visible response
        response = response.replace(/```json\n[\s\S]*?\n```/, '').trim();
      } catch (e) {
        // Invalid JSON, ignore
      }
    }

    return c.json({ response, idea });
  } catch (error) {
    console.error('Brainstorm error:', error);
    return c.json({ error: 'Failed to process brainstorming request' }, 500);
  }
});

// ==================== STORYBOARD ROUTES ====================

// Get storyboards for a script
app.get('/api/storyboard/:scriptId', authMiddleware, (c) => {
  const user = c.get('user');
  const scriptId = c.req.param('scriptId');

  // Check access to script
  const checkStmt = db.query('SELECT user_id FROM scripts WHERE id = ?');
  const script = checkStmt.get(scriptId) as any;
  
  if (!script) {
    return c.json({ error: 'Script not found' }, 404);
  }

  if (script.user_id !== user.userId) {
    const collabStmt = db.query('SELECT id FROM script_collaborators WHERE script_id = ? AND user_id = ?');
    const collab = collabStmt.get(scriptId, user.userId);
    if (!collab) {
      return c.json({ error: 'Access denied' }, 403);
    }
  }

  // Get all storyboards for this script
  const storyboardsStmt = db.query('SELECT id, data, created_at FROM storyboards WHERE script_id = ? ORDER BY created_at DESC');
  const storyboards = storyboardsStmt.all(scriptId);
  
  return c.json(storyboards);
});

// ==================== AI PROVIDER SETTINGS ====================

// Get user's AI provider settings
app.get('/api/ai-provider', authMiddleware, (c) => {
  const user = c.get('user');
  
  const stmt = db.query('SELECT provider, model FROM ai_provider_settings WHERE user_id = ?');
  const settings = stmt.get(user.userId) as any;
  
  // Return defaults if no settings found
  if (!settings) {
    return c.json({
      provider: 'nvidia',
      model: 'qwen/qwen3-235b-a22b',
      isDefault: true
    });
  }
  
  return c.json({
    provider: settings.provider,
    model: settings.model,
    isDefault: false
  });
});

// Update user's AI provider settings
app.post('/api/ai-provider', authMiddleware, async (c) => {
  const user = c.get('user');
  const { provider, model, apiKey } = await c.req.json();

  if (!provider || !model) {
    return c.json({ error: 'Provider and model are required' }, 400);
  }

  // Valid providers
  const validProviders = ['nvidia', 'openai', 'anthropic', 'google', 'custom'];
  if (!validProviders.includes(provider)) {
    return c.json({ error: 'Invalid provider' }, 400);
  }

  // Upsert settings
  const existingStmt = db.query('SELECT id FROM ai_provider_settings WHERE user_id = ?');
  const existing = existingStmt.get(user.userId);

  if (existing) {
    const updateStmt = db.query('UPDATE ai_provider_settings SET provider = ?, model = ?, updated_at = ? WHERE user_id = ?');
    updateStmt.run(provider, model, new Date().toISOString(), user.userId);
  } else {
    const insertStmt = db.query('INSERT INTO ai_provider_settings (user_id, provider, model) VALUES (?, ?, ?)');
    insertStmt.run(user.userId, provider, model);
  }

  // Note: API key should be stored securely in environment variables or a secrets manager
  // For BYOK, the user would need to set NVIDIA_API_KEY or similar

  return c.json({ success: true, provider, model });
});

// Health check
app.get('/health', (c) => c.json({ status: 'ok', version: '1.0.0' }));

// SPA fallback — serve index.html for all non-API, non-asset routes
app.get('*', async (c) => {
  const file = Bun.file('/home/workspace/scriptflow/api/dist/index.html');
  if (await file.exists()) {
    return new Response(file, { headers: { 'Content-Type': 'text/html' } });
  }
  return c.text('Not Found', 404);
});

const PORT = process.env.PORT || 3001;
console.log(`Server running on port ${PORT}`);

export default {
  port: PORT,
  fetch: app.fetch,
  idleTimeout: 255,
};
