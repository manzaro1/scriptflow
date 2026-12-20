/**
 * Security Middleware for ScriptFlow
 * Implements the 4 essential security measures:
 * 1. Rate Limiting / DDOS Protection
 * 2. Input Sanitization
 * 3. API Key Rotation
 * 4. RBAC/RLS (Row-Level Security)
 */

import type { Context } from 'hono';

// ==================== 1. RATE LIMITING ====================

interface RateLimitEntry {
  count: number;
  resetAt: number;
  blocked: boolean;
}

const rateLimitStore = new Map<string, RateLimitEntry>();

// Clean up expired entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateLimitStore.entries()) {
    if (entry.resetAt < now) {
      rateLimitStore.delete(key);
    }
  }
}, 5 * 60 * 1000);

/**
 * Rate limiting middleware
 * @param maxRequests - Maximum requests per window
 * @param windowMs - Time window in milliseconds
 * @param keyGenerator - Function to generate unique key (default: IP)
 */
export function rateLimit(options: {
  maxRequests?: number;
  windowMs?: number;
  keyGenerator?: (c: Context) => string;
  skipPaths?: string[];
} = {}) {
  const {
    maxRequests = 100,
    windowMs = 60 * 1000, // 1 minute
    keyGenerator = (c) => c.req.header('x-forwarded-for') || c.req.header('x-real-ip') || 'unknown',
    skipPaths = ['/health', '/api/health'],
  } = options;

  return async (c: Context, next: () => Promise<void>) => {
    const path = new URL(c.req.url).pathname;
    
    // Skip rate limiting for certain paths
    if (skipPaths.some(p => path.startsWith(p))) {
      return next();
    }

    const key = keyGenerator(c);
    const now = Date.now();
    
    const entry = rateLimitStore.get(key);
    
    if (!entry || entry.resetAt < now) {
      // New window
      rateLimitStore.set(key, {
        count: 1,
        resetAt: now + windowMs,
        blocked: false,
      });
      return next();
    }
    
    if (entry.blocked) {
      // Still blocked
      const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
      c.header('Retry-After', String(retryAfter));
      c.header('X-RateLimit-Limit', String(maxRequests));
      c.header('X-RateLimit-Remaining', '0');
      c.header('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));
      return c.json({
        error: 'Too many requests',
        message: `Rate limit exceeded. Try again in ${retryAfter} seconds.`,
        retryAfter,
      }, 429);
    }
    
    if (entry.count >= maxRequests) {
      // Exceeded limit
      entry.blocked = true;
      const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
      c.header('Retry-After', String(retryAfter));
      c.header('X-RateLimit-Limit', String(maxRequests));
      c.header('X-RateLimit-Remaining', '0');
      c.header('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));
      return c.json({
        error: 'Too many requests',
        message: `Rate limit exceeded. Try again in ${retryAfter} seconds.`,
        retryAfter,
      }, 429);
    }
    
    // Increment counter
    entry.count++;
    c.header('X-RateLimit-Limit', String(maxRequests));
    c.header('X-RateLimit-Remaining', String(maxRequests - entry.count));
    c.header('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));
    
    return next();
  };
}

// Stricter rate limit for auth endpoints (login, signup)
export function authRateLimit() {
  return rateLimit({
    maxRequests: 10, // 10 attempts
    windowMs: 15 * 60 * 1000, // 15 minutes
    keyGenerator: (c) => {
      // Rate limit by IP + email for login attempts
      const email = c.req.header('x-auth-email') || '';
      const ip = c.req.header('x-forwarded-for') || c.req.header('x-real-ip') || 'unknown';
      return `auth:${ip}:${email}`;
    },
    skipPaths: [],
  });
}

// Stricter rate limit for AI endpoints (expensive operations)
export function aiRateLimit() {
  return rateLimit({
    maxRequests: 30, // 30 AI requests
    windowMs: 60 * 1000, // 1 minute
    keyGenerator: (c) => {
      const auth = c.req.header('authorization') || '';
      return `ai:${auth.slice(0, 20)}`; // Use token prefix
    },
    skipPaths: [],
  });
}

// ==================== ADMIN SECURITY ====================

const adminFailureStore = new Map<string, { count: number; resetAt: number }>();
const ADMIN_MAX_FAILURES = 8;
const ADMIN_WINDOW_MS = 15 * 60 * 1000;

export function recordAdminFailure(ip: string) {
  const now = Date.now();
  const key = String(ip || 'unknown');
  const entry = adminFailureStore.get(key);
  if (!entry || entry.resetAt < now) {
    adminFailureStore.set(key, { count: 1, resetAt: now + ADMIN_WINDOW_MS });
  } else {
    entry.count++;
  }
}

export function isAdminLockedOut(ip: string): boolean {
  const now = Date.now();
  const entry = adminFailureStore.get(String(ip || 'unknown'));
  return !!entry && entry.resetAt > now && entry.count >= ADMIN_MAX_FAILURES;
}

export function clearAdminFailures(ip: string) {
  adminFailureStore.delete(String(ip || 'unknown'));
}

// ==================== 2. INPUT SANITIZATION ====================

/**
 * Sanitize string input to prevent XSS and injection attacks
 */
export function sanitizeString(input: string): string {
  if (!input) return '';
  
  // Remove null bytes
  let sanitized = input.replace(/\0/g, '');
  
  // Remove control characters except newlines and tabs
  sanitized = sanitized.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  
  // Escape HTML entities
  sanitized = sanitized
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
  
  return sanitized;
}

/**
 * Validate and sanitize email
 */
export function sanitizeEmail(email: string): string | null {
  if (!email) return null;
  
  const trimmed = email.toLowerCase().trim();
  
  // Basic email validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(trimmed)) {
    return null;
  }
  
  // Limit length
  if (trimmed.length > 254) {
    return null;
  }
  
  return trimmed;
}

/**
 * Validate UUID format
 */
export function isValidUUID(uuid: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
}

/**
 * Sanitize object recursively
 */
export function sanitizeObject<T extends Record<string, any>>(obj: T): T {
  const result: Record<string, any> = {};
  
  for (const [key, value] of Object.entries(obj)) {
    // Validate key
    if (!/^[a-zA-Z0-9_-]+$/.test(key)) {
      continue; // Skip invalid keys
    }
    
    if (typeof value === 'string') {
      result[key] = sanitizeString(value);
    } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      result[key] = sanitizeObject(value);
    } else if (Array.isArray(value)) {
      result[key] = value.map(v => 
        typeof v === 'string' ? sanitizeString(v) : 
        typeof v === 'object' && v !== null ? sanitizeObject(v) : v
      );
    } else {
      result[key] = value;
    }
  }
  
  return result as T;
}

/**
 * Validate content length
 */
export function validateContentLength(content: string, maxLength: number = 100000): boolean {
  if (!content) return true;
  return content.length <= maxLength;
}

// ==================== 3. API KEY ROTATION ====================

interface APIKeyInfo {
  id: string;
  keyHash: string;
  createdAt: number;
  expiresAt: number;
  lastUsedAt: number;
  rotationDue: boolean;
}

const apiKeys = new Map<string, APIKeyInfo>();

/**
 * Generate secure API key
 */
export function generateAPIKey(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Hash API key for storage
 */
export async function hashAPIKey(key: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(key);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Register new API key
 */
export function registerAPIKey(id: string, key: string, expiresAfterDays: number = 90): APIKeyInfo {
  const now = Date.now();
  const expiresAt = now + (expiresAfterDays * 24 * 60 * 60 * 1000);
  
  const info: APIKeyInfo = {
    id,
    keyHash: '', // Will be set asynchronously
    createdAt: now,
    expiresAt,
    lastUsedAt: now,
    rotationDue: false,
  };
  
  apiKeys.set(id, info);
  return info;
}

/**
 * Check if API key needs rotation
 */
export function checkKeyRotation(keyId: string): { needsRotation: boolean; reason: string } {
  const info = apiKeys.get(keyId);
  
  if (!info) {
    return { needsRotation: false, reason: 'Key not tracked' };
  }
  
  const now = Date.now();
  const daysSinceCreation = (now - info.createdAt) / (24 * 60 * 60 * 1000);
  
  // Recommend rotation after 80% of expiry time
  if (daysSinceCreation > 72) { // 72 days for 90-day keys
    return { needsRotation: true, reason: 'Key approaching expiry' };
  }
  
  // Check if unused for 30+ days
  const daysSinceUse = (now - info.lastUsedAt) / (24 * 60 * 60 * 1000);
  if (daysSinceUse > 30) {
    return { needsRotation: true, reason: 'Key unused for 30+ days' };
  }
  
  return { needsRotation: false, reason: 'Key is healthy' };
}

/**
 * Update last used timestamp
 */
export function touchKey(keyId: string): void {
  const info = apiKeys.get(keyId);
  if (info) {
    info.lastUsedAt = Date.now();
  }
}

// ==================== 4. ROW-LEVEL SECURITY (RLS) ====================

/**
 * Check if user owns resource
 */
export function ownsResource(userId: string, resourceUserId: string): boolean {
  return userId === resourceUserId;
}

/**
 * Check if user has access to script (owner or collaborator)
 */
export function hasScriptAccess(db: any, userId: string, scriptId: string): boolean {
  // Check ownership
  const script = db.query('SELECT user_id FROM scripts WHERE id = ?').get(scriptId) as any;
  if (!script) return false;
  
  if (script.user_id === userId) return true;
  
  // Check collaborator status
  const collaborator = db.query(
    'SELECT id FROM script_collaborators WHERE script_id = ? AND user_id = ?'
  ).get(scriptId, userId);
  
  return !!collaborator;
}

/**
 * Check if user has write access to script
 */
export function hasScriptWriteAccess(db: any, userId: string, scriptId: string): boolean {
  // Check ownership
  const script = db.query('SELECT user_id FROM scripts WHERE id = ?').get(scriptId) as any;
  if (!script) return false;
  
  if (script.user_id === userId) return true;
  
  // Check editor collaborator status
  const collaborator = db.query(
    "SELECT id FROM script_collaborators WHERE script_id = ? AND user_id = ? AND role = 'editor'"
  ).get(scriptId, userId);
  
  return !!collaborator;
}

/**
 * Filter scripts for user (RLS)
 */
export function filterScriptsForUser(db: any, userId: string): any[] {
  // Get scripts where user is owner or collaborator
  const scripts = db.query(`
    SELECT DISTINCT s.* FROM scripts s
    LEFT JOIN script_collaborators sc ON s.id = sc.script_id
    WHERE s.user_id = ? OR sc.user_id = ?
    ORDER BY s.updated_at DESC
  `).all(userId, userId);
  
  return scripts;
}

/**
 * Security headers middleware
 */
export function securityHeaders() {
  return async (c: Context, next: () => Promise<void>) => {
    // Prevent clickjacking
    c.header('X-Frame-Options', 'DENY');
    
    // Prevent MIME sniffing
    c.header('X-Content-Type-Options', 'nosniff');
    
    // Enable XSS protection
    c.header('X-XSS-Protection', '1; mode=block');
    
    // Content Security Policy
    c.header('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' https://api.nvidia.com https://build-api.chatai.ai;");
    
    // Referrer Policy
    c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    
    // Permissions Policy
    c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    
    return next();
  };
}

/**
 * Request validation middleware
 */
export function validateRequest(options: {
  maxBodySize?: number;
  requireContentType?: boolean;
} = {}) {
  const { maxBodySize = 1024 * 1024, requireContentType = true } = options;
  
  return async (c: Context, next: () => Promise<void>) => {
    // Check content length
    const contentLength = parseInt(c.req.header('content-length') || '0');
    if (contentLength > maxBodySize) {
      return c.json({ error: 'Request body too large' }, 413);
    }
    
    // Check content type for POST/PUT/PATCH
    if (['POST', 'PUT', 'PATCH'].includes(c.req.method) && requireContentType) {
      const contentType = c.req.header('content-type');
      if (!contentType?.includes('application/json')) {
        return c.json({ error: 'Content-Type must be application/json' }, 415);
      }
    }
    
    return next();
  };
}

/**
 * Log security events
 */
export function logSecurityEvent(event: {
  type: 'rate_limit_exceeded' | 'invalid_auth' | 'suspicious_input' | 'key_rotation_needed';
  ip?: string;
  userId?: string;
  details: string;
}): void {
  const timestamp = new Date().toISOString();
  console.log(`[SECURITY] ${timestamp} | ${event.type} | IP: ${event.ip || 'unknown'} | User: ${event.userId || 'anonymous'} | ${event.details}`);
}