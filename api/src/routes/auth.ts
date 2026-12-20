import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../db';
import { sendPasswordResetEmail } from '../agentmail';
import {
  hashPassword,
  verifyPassword,
  generateToken,
  verifyToken,
  generateUserId,
} from '../auth';
import { randomBytes } from 'crypto';

const auth = new Hono();

const emailSchema = z.string().trim().email().max(254);
const signupSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(1024),
});
const signinSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(1024),
});
const profileSchema = z.object({
  full_name: z.string().trim().max(120).optional(),
  country: z.string().trim().max(100).optional(),
  profession: z.string().trim().max(120).optional(),
  marketing_consent: z.union([z.boolean(), z.literal(0), z.literal(1)]).optional(),
});

// Password reset
auth.post('/forgot-password', async (c) => {
  try {
    const body = await c.req.json();
    const parsed = z.object({ email: emailSchema }).safeParse(body);
    if (!parsed.success) return c.json({ error: 'A valid email is required' }, 400);
    const normalizedEmail = parsed.data.email.toLowerCase();
    const user = db.query('SELECT id, email FROM users WHERE email = ?').get(normalizedEmail) as { id: string; email: string } | undefined;
    if (!user) return c.json({ message: 'If that email exists, you will receive reset instructions' });

    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    db.query('DELETE FROM password_reset_tokens WHERE email = ? AND used_at IS NULL').run(normalizedEmail);
    db.query('INSERT INTO password_reset_tokens (token, email, expires_at) VALUES (?, ?, ?)').run(token, normalizedEmail, expiresAt);

    const origin = (c.req.header('origin') || 'https://www.skriptflo.com').replace(/\/$/, '');
    const resetUrl = `${origin}/reset-password?token=${token}`;
    await sendPasswordResetEmail(normalizedEmail, resetUrl, origin);
    return c.json({ success: true, message: 'If that email exists, you will receive reset instructions', resetLink: resetUrl });
  } catch (error) {
    console.error('Forgot password error:', error);
    return c.json({ error: 'Something went wrong' }, 500);
  }
});

auth.get('/verify-reset-token', async (c) => {
  try {
    const token = c.req.query('token');
    if (!token) return c.json({ valid: false, error: 'Token is required' }, 400);
    const resetData = db.query('SELECT token, email, expires_at, used_at FROM password_reset_tokens WHERE token = ?').get(token) as any;
    if (!resetData || resetData.used_at || new Date(resetData.expires_at).getTime() < Date.now()) {
      return c.json({ valid: false, error: 'Invalid or expired token' }, 400);
    }
    return c.json({ valid: true, email: resetData.email });
  } catch (error) {
    console.error('Verify token error:', error);
    return c.json({ valid: false, error: 'Something went wrong' }, 500);
  }
});

auth.post('/reset-password', async (c) => {
  try {
    const body = await c.req.json();
    const parsed = z.object({
      token: z.string().min(1).max(256),
      password: z.string().min(8).max(1024),
    }).safeParse(body);
    if (!parsed.success) return c.json({ error: 'A valid token and password of at least 8 characters are required' }, 400);
    const { token, password } = parsed.data;
    const resetData = db.query('SELECT token, email, expires_at, used_at FROM password_reset_tokens WHERE token = ?').get(token) as any;
    if (!resetData || resetData.used_at || new Date(resetData.expires_at).getTime() < Date.now()) {
      return c.json({ error: 'Invalid or expired token' }, 400);
    }
    const hashedPassword = await hashPassword(password);
    db.query('UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE email = ?').run(hashedPassword, resetData.email);
    db.query('UPDATE password_reset_tokens SET used_at = CURRENT_TIMESTAMP WHERE token = ?').run(token);
    return c.json({ success: true, message: 'Password reset successful. You can now log in.' });
  } catch (error) {
    console.error('Reset password error:', error);
    return c.json({ error: 'Something went wrong' }, 500);
  }
});

// Sign up
auth.post('/signup', async (c) => {
  const body = await c.req.json();
  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'A valid email and password are required' }, 400);
  const { email, password } = parsed.data;
  const normalizedEmail = email.toLowerCase();
  const existing = db.query('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) return c.json({ error: 'User already exists' }, 409);

  const id = generateUserId();
  const passwordHash = await hashPassword(password);
  try {
    db.query('INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)').run(id, normalizedEmail, passwordHash);
  } catch (e) {
    db.query('INSERT INTO users (id, email, password_hash, profile_complete) VALUES (?, ?, ?, 0)').run(id, normalizedEmail, passwordHash);
  }
  const token = generateToken(id, normalizedEmail);
  return c.json({ user: { id, email: normalizedEmail, full_name: '', country: '', profession: '', profile_complete: 0, marketing_consent: 0 }, token }, 201);
});

// Sign in
auth.post('/signin', async (c) => {
  const body = await c.req.json();
  const parsed = signinSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'A valid email and password are required' }, 400);
  const { email, password } = parsed.data;
  const normalizedEmail = email.toLowerCase();
  const stmt = db.query('SELECT * FROM users WHERE email = ?');
  const user = stmt.get(normalizedEmail) as any;
  if (!user) return c.json({ error: 'Invalid email or password' }, 401);
  const valid = await verifyPassword(password, user.password_hash);
  if (!valid) return c.json({ error: 'Invalid email or password' }, 401);

  try { db.query("UPDATE users SET last_login_at = CURRENT_TIMESTAMP, last_seen_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(user.id); } catch {}
  const token = generateToken(user.id, user.email);
  return c.json({
    user: { id: user.id, email: user.email, full_name: user.full_name || '', country: user.country || '', profession: user.profession || '', profile_complete: user.profile_complete || 0, marketing_consent: user.marketing_consent || 0, is_admin: user.is_admin || 0, is_paid: user.is_paid || 0, is_owner: user.is_owner || 0 },
    token,
  });
});

// Google auth
auth.post('/google', async (c) => {
  try {
    const { credential: googleToken } = await c.req.json();
    if (!googleToken) return c.json({ error: 'Google token required' }, 400);

    const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '279400588866-7r2i1pece4qa8t59i5pb1ne20qpo4uol.apps.googleusercontent.com';
    const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${googleToken}`);
    if (!response.ok) return c.json({ error: 'Invalid Google token' }, 401);

    const googleUser = await response.json() as any;
    if (googleUser.aud !== GOOGLE_CLIENT_ID) return c.json({ error: 'Invalid client ID' }, 401);

    const email = String(googleUser.email || '').toLowerCase().trim();
    if (!email) return c.json({ error: 'No email in Google token' }, 400);

    let user = db.query('SELECT * FROM users WHERE email = ?').get(email) as any;
    if (!user) {
      const id = generateUserId();
      // Schema-compatible insert (active DB may not have full_name/country/profession columns)
      try {
        db.query('INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)').run(id, email, null);
      } catch (e) {
        db.query('INSERT INTO users (id, email, password_hash, profile_complete) VALUES (?, ?, ?, 0)').run(id, email, null);
      }
      user = db.query('SELECT * FROM users WHERE id = ?').get(id) as any;
    }

    try { db.query("UPDATE users SET last_login_at = CURRENT_TIMESTAMP, last_seen_at = CURRENT_TIMESTAMP WHERE id = ?").run(user.id); } catch {}
    const token = generateToken(user.id, user.email);
    return c.json({
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name || '',
        country: user.country || '',
        profession: user.profession || '',
        profile_complete: user.profile_complete || 0,
        marketing_consent: user.marketing_consent || 0,
        is_admin: user.is_admin || 0, is_paid: user.is_paid || 0, is_owner: user.is_owner || 0,
      },
      token,
    });
  } catch (error) {
    console.error('Google auth error:', error);
    return c.json({ error: 'Google authentication failed' }, 500);
  }
});

// Get current user
auth.get('/user', async (c) => {
  const auth = c.req.header('authorization');
  if (!auth?.startsWith('Bearer ')) return c.json({ error: 'Unauthorized' }, 401);
  const token = auth.slice(7);
  const payload = verifyToken(token);
  if (!payload) return c.json({ error: 'Invalid token' }, 401);

  const user = db.query('SELECT * FROM users WHERE id = ?').get(payload.userId) as any;
  if (!user) return c.json({ error: 'User not found' }, 404);
  try { db.query("UPDATE users SET last_seen_at = CURRENT_TIMESTAMP WHERE id = ?").run(user.id); } catch {}
  return c.json({
    user: {
      id: user.id, email: user.email, full_name: user.full_name || '', country: user.country || '',
      profession: user.profession || '', profile_complete: user.profile_complete || 0,
      marketing_consent: user.marketing_consent || 0,
      is_admin: user.is_admin || 0, is_paid: user.is_paid || 0, is_owner: user.is_owner || 0,
    },
  });
});

// Update profile
auth.patch('/profile', async (c) => {
  const authHeader = c.req.header('authorization');
  if (!authHeader?.startsWith('Bearer ')) return c.json({ error: 'Unauthorized' }, 401);
  const token = authHeader.slice(7);
  const payload = verifyToken(token);
  if (!payload) return c.json({ error: 'Invalid token' }, 401);

  const body = await c.req.json();
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Profile fields must be valid strings within their allowed lengths' }, 400);
  const { full_name, country, profession, marketing_consent } = parsed.data;
  const updates: string[] = [];
  const values: (string | number)[] = [];

  if (full_name !== undefined) { updates.push('full_name = ?'); values.push(full_name); }
  if (country !== undefined) { updates.push('country = ?'); values.push(country); }
  if (profession !== undefined) { updates.push('profession = ?'); values.push(profession); }
  if (marketing_consent !== undefined) { updates.push('marketing_consent = ?'); values.push(Number(marketing_consent)); }

  if (updates.length > 0) {
    try {
      updates.push('profile_complete = 1');
      values.push(payload.userId);
      db.query(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    } catch (e) {
      // ignore schema mismatch for optional profile fields
    }
  }

  const user = db.query('SELECT * FROM users WHERE id = ?').get(payload.userId) as any;
  return c.json({
    user: { id: user.id, email: user.email, full_name: user.full_name || '', country: user.country || '', profession: user.profession || '', profile_complete: user.profile_complete || 0, marketing_consent: user.marketing_consent || 0 },
  });
});

export default auth;
