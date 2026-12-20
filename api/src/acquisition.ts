/**
 * Acquisition tracking — makes the funnel (impression → click → signup → activation)
 * measurable and attributes every signup to a source.
 *
 * Three pieces of storage:
 *  - `signup_attributions`  : per-user touch history (source, utm, referrer, landing path)
 *  - `acquisition_events`    : anonymous funnel events, joined via `visitor_id`
 *  - `users` columns         : denormalised first-touch snapshot on the user row
 *
 * Test/QA accounts are flagged on the user row so every downstream metric and the
 * weekly digest job can exclude synthetic traffic.
 */

import { db } from './db';
import { randomUUID } from 'crypto';
import { isTestEmail, testEmailReason } from './test-accounts';

export interface Attribution {
  source: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string;
  utm_term: string;
  referrer: string;
  landing_path: string;
  visitor_id: string;
}

const SOCIAL_HOSTS = [
  'facebook.com',
  'instagram.com',
  'twitter.com',
  'x.com',
  'linkedin.com',
  'tiktok.com',
  'youtube.com',
  'reddit.com',
  'whatsapp.com',
  't.co',
  'pinterest.com',
  'threads.net',
  'mastodon.social',
  'bsky.app',
];

const MAX_FIELD_LENGTH = 200;

function clean(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).trim().slice(0, MAX_FIELD_LENGTH);
}

function hostOf(url: string): string {
  if (!url) return '';
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

/**
 * Derives the high-level channel when the client did not send an explicit one.
 * `referral` for third-party links, `social` for known social hosts, `direct` otherwise.
 */
export function deriveSource(utmMedium: string, referrer: string): string {
  if (utmMedium) {
    const medium = utmMedium.toLowerCase();
    if (medium.includes('social') || medium.includes('cpc') || medium.includes('paid')) {
      return medium.includes('social') ? 'social' : 'paid';
    }
    if (medium === 'email' || medium === 'newsletter') return 'email';
    if (medium === 'referral') return 'referral';
  }

  const host = hostOf(referrer);
  if (host) {
    if (SOCIAL_HOSTS.some((s) => host === s || host.endsWith(`.${s}`))) return 'social';
    return 'referral';
  }

  return 'direct';
}

/**
 * Normalises a raw attribution payload coming from the browser.
 * Missing values are filled in so every row has a non-empty, groupable source.
 */
export function normalizeAttribution(input: any = {}): Attribution {
  const source = clean(input.source).toLowerCase();
  // GDPR: Do not collect UTM parameters by default
  const utm_source = '';
  const utm_medium = '';
  const utm_campaign = '';
  const utm_content = '';
  const utm_term = '';
  const referrer = clean(input.referrer);
  const landing_path = clean(input.landing_path);
  const visitor_id = clean(input.visitor_id);

  const resolvedSource = source || deriveSource(utm_medium, referrer);

  return {
    source: resolvedSource,
    utm_source,
    utm_medium,
    utm_campaign,
    utm_content,
    utm_term,
    referrer,
    landing_path,
    visitor_id,
  };
}

/**
 * Persists attribution for a newly created account.
 * The first touch wins: if the user already has a signup touch, the original
 * `first_touch_at` and source are preserved.
 */
export function captureSignupAttribution(userId: string, attribution: Attribution): void {
  const now = new Date().toISOString();

  const existing = db
    .query(
      `SELECT id, source, utm_source, first_touch_at
       FROM signup_attributions
       WHERE user_id = ? AND touch_type = 'signup'
       ORDER BY id ASC LIMIT 1`,
    )
    .get(userId) as any;

  const isFirstTouch = !existing;
  const firstTouchAt = existing?.first_touch_at || now;

  db.query(
    `INSERT INTO signup_attributions
       (user_id, touch_type, source, utm_source, utm_medium, utm_campaign, utm_content,
        utm_term, referrer, landing_path, visitor_id, is_first_touch, first_touch_at, created_at)
     VALUES (?, 'signup', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    userId,
    attribution.source,
    attribution.utm_source,
    attribution.utm_medium,
    attribution.utm_campaign,
    attribution.utm_content,
    attribution.utm_term,
    attribution.referrer,
    attribution.landing_path,
    attribution.visitor_id,
    isFirstTouch ? 1 : 0,
    firstTouchAt,
    now,
  );

  // Denormalised snapshot on the user row — one query gives the whole first-touch story.
  if (isFirstTouch) {
    db.query(
      `UPDATE users SET
         signup_source = ?, utm_source = ?, utm_medium = ?, utm_campaign = ?,
         referrer = ?, first_touch_at = ?, first_touch_path = ?
       WHERE id = ?`,
    ).run(
      attribution.source,
      attribution.utm_source,
      attribution.utm_medium,
      attribution.utm_campaign,
      attribution.referrer,
      firstTouchAt,
      attribution.landing_path,
      userId,
    );
  }
}

/**
 * Records an anonymous funnel event. `visitor_id` is the join key between an
 * impression/click on the landing page and the signup that follows it.
 */
export function trackAcquisitionEvent(data: {
  event_type: string;
  visitor_id?: string;
  user_id?: string;
  source?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  referrer?: string;
  landing_path?: string;
  metadata?: any;
}): string {
  const id = randomUUID();
  const attribution = normalizeAttribution(data);
  const metadata = data.metadata === undefined ? '' : JSON.stringify(data.metadata).slice(0, 1000);

  db.query(
    `INSERT INTO acquisition_events
       (id, event_type, visitor_id, user_id, source, utm_source, utm_medium, utm_campaign,
        referrer, landing_path, metadata, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    clean(data.event_type).toLowerCase() || 'unknown',
    attribution.visitor_id,
    data.user_id || null,
    attribution.source,
    attribution.utm_source,
    attribution.utm_medium,
    attribution.utm_campaign,
    attribution.referrer,
    attribution.landing_path,
    metadata,
    new Date().toISOString(),
  );

  return id;
}

/** Adds a lead to the waitlist. Returns 'created' or 'duplicate'. */
export function addToWaitlist(input: {
  email: string;
  name?: string;
  attribution?: Partial<Attribution>;
}): { status: 'created' | 'duplicate'; id?: number; created_at?: string } {
  const email = clean(input.email).toLowerCase();
  const attribution = normalizeAttribution(input.attribution || {});

  const existing = db.query('SELECT id FROM waitlist WHERE email = ?').get(email) as any;
  if (existing) return { status: 'duplicate', id: existing.id };

  const now = new Date().toISOString();
  db.query(
    `INSERT INTO waitlist
       (email, name, source, utm_source, utm_medium, utm_campaign, referrer, landing_path, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    email,
    clean(input.name),
    attribution.source,
    attribution.utm_source,
    attribution.utm_medium,
    attribution.utm_campaign,
    attribution.referrer,
    attribution.landing_path,
    now,
  );

  const row = db.query('SELECT id, created_at FROM waitlist WHERE email = ?').get(email) as any;
  return { status: 'created', id: row?.id, created_at: row?.created_at };
}

/** Links a waitlist entry to the account that later signed up. */
export function linkWaitlistToUser(email: string, userId: string): void {
  db.query('UPDATE waitlist SET converted_user_id = ? WHERE email = ? AND converted_user_id IS NULL').run(
    userId,
    clean(email).toLowerCase(),
  );
}

export function listWaitlist(limit = 100) {
  return db
    .query(
      `SELECT id, email, name, source, utm_source, utm_medium, utm_campaign, referrer,
              landing_path, converted_user_id, created_at
       FROM waitlist ORDER BY id DESC LIMIT ?`,
    )
    .all(limit);
}

/**
 * Funnel report. Synthetic (test/QA) traffic is excluded everywhere so the numbers
 * describe real acquisition only.
 */
export function getAcquisitionReport(days = 30) {
  const windowDays = Math.max(1, Math.min(365, Number(days) || 30));
  const since = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000)
    .toISOString()
    .replace('T', ' ')
    .slice(0, 19);

  const eventsByType = db
    .query(
      `SELECT event_type, COUNT(*) AS count
       FROM acquisition_events
       WHERE created_at >= ?
       GROUP BY event_type`,
    )
    .all(since) as any[];

  const eventCounts: Record<string, number> = {};
  for (const row of eventsByType) eventCounts[row.event_type] = row.count;

  const impressions = eventCounts.impression || 0;
  const clicks = eventCounts.click || 0;

  const signups = db
    .query(
      `SELECT COUNT(*) AS count FROM users
       WHERE created_at >= ? AND COALESCE(is_test_account, 0) = 0`,
    )
    .get(since) as any;

  const activations = db
    .query(
      `SELECT COUNT(DISTINCT s.user_id) AS count
       FROM scripts s
       JOIN users u ON u.id = s.user_id
       WHERE s.created_at >= ? AND COALESCE(u.is_test_account, 0) = 0`,
    )
    .get(since) as any;

  const waitlistTotal = db.query('SELECT COUNT(*) AS count FROM waitlist').get() as any;
  const waitlistConverted = db
    .query('SELECT COUNT(*) AS count FROM waitlist WHERE converted_user_id IS NOT NULL')
    .get() as any;

  const bySource = db
    .query(
      `SELECT signup_source AS source, COUNT(*) AS signups FROM users
       WHERE created_at >= ? AND COALESCE(is_test_account, 0) = 0
       GROUP BY signup_source ORDER BY signups DESC`,
    )
    .all(since) as any[];

  const byUtmSource = db
    .query(
      `SELECT utm_source, COUNT(*) AS signups FROM users
       WHERE created_at >= ? AND COALESCE(is_test_account, 0) = 0
       GROUP BY utm_source ORDER BY signups DESC LIMIT 25`,
    )
    .all(since) as any[];

  const excludedTestAccounts = db
    .query('SELECT COUNT(*) AS count FROM users WHERE COALESCE(is_test_account, 0) = 1')
    .get() as any;

  const totalSignups = signups?.count || 0;
  const totalActivations = activations?.count || 0;

  return {
    window_days: windowDays,
    since,
    funnel: {
      impressions,
      clicks,
      signups: totalSignups,
      activations: totalActivations,
    },
    rates: {
      impression_to_click: impressions > 0 ? Number((clicks / impressions).toFixed(4)) : null,
      click_to_signup: clicks > 0 ? Number((totalSignups / clicks).toFixed(4)) : null,
      signup_to_activation: totalSignups > 0 ? Number((totalActivations / totalSignups).toFixed(4)) : null,
    },
    waitlist: {
      total: waitlistTotal?.count || 0,
      converted: waitlistConverted?.count || 0,
    },
    signups_by_source: bySource.map((r) => ({ source: r.source, signups: r.signups })),
    signups_by_utm_source: byUtmSource.map((r) => ({ utm_source: r.utm_source, signups: r.signups })),
    excluded_test_accounts: excludedTestAccounts?.count || 0,
  };
}

/** Flags (or un-flags) an account as synthetic. Used at signup and by the backfill. */
export function flagTestAccount(userId: string, email: string): boolean {
  const isTest = isTestEmail(email);
  db.query('UPDATE users SET is_test_account = ? WHERE id = ?').run(isTest ? 1 : 0, userId);
  return isTest;
}

/**
 * One-off migration for accounts that predate attribution capture.
 * - test/QA accounts get flagged so they stop receiving customer-facing email
 * - accounts without attribution are grouped as 'legacy' instead of 'direct',
 *   so the report never claims organic signups that were never attributed
 */
export function backfillAcquisitionColumns(): { testAccounts: number; legacyUsers: number } {
  const users = db.query('SELECT id, email, signup_source FROM users').all() as any[];

  const flagStmt = db.query('UPDATE users SET is_test_account = ?, signup_source = ? WHERE id = ?');
  const legacyStmt = db.query(
    "UPDATE users SET signup_source = 'legacy', utm_source = 'legacy' WHERE id = ? AND signup_source = ''",
  );

  let testAccounts = 0;
  let legacyUsers = 0;

  for (const user of users) {
    if (isTestEmail(user.email)) {
      flagStmt.run(1, user.signup_source ? user.signup_source : 'test', user.id);
      testAccounts++;
    } else if (!user.signup_source) {
      legacyStmt.run(user.id);
      legacyUsers++;
    }
  }

  return { testAccounts, legacyUsers };
}

export { isTestEmail, testEmailReason };
