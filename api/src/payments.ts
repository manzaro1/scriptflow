import type { Context } from 'hono';
import { db } from './db';
import { createHmac } from 'crypto';

// PayChangu configuration
const PAYCHANGU_SECRET_KEY = process.env.PAYCHANGU_SECRET_KEY || '';
const PAYCHANGU_PUBLIC_KEY = process.env.PAYCHANGU_PUBLIC_KEY || '';
const PAYCHANGU_WEBHOOK_SECRET = process.env.PAYCHANGU_WEBHOOK_SECRET || '';
const PAYCHANGU_BASE_URL = 'https://api.paychangu.com';
// Public site URL used for PayChangu return/checkout URLs (user-facing)
const PUBLIC_URL = process.env.SCRIPTFLOW_PUBLIC_URL || 'https://www.skriptflo.com';

// ============================================
// SCRIPTFLOW 4-TIER PRICING PLAN
// ============================================

// Exchange rate: 1 USD = 1750 MWK (configurable via env)
const USD_TO_MWK = parseInt(process.env.USD_TO_MWK || '1750', 10);

export const PRICING_PLANS = {
  free: {
    id: 'free',
    name: 'Free',
    description: 'Start your screenwriting journey',
    priceMonthlyMWK: 0,
    priceYearlyMWK: 0,
    priceMonthlyUSD: 0,
    priceYearlyUSD: 0,
    currency: 'MWK',
    features: {
      // Script Writing
      maxScripts: 1,
      industryFormatting: true,
      exportFormats: ['PDF'],
      autoSave: true,
      weeklyBackup: false,
      
      // AI Features
      sceneGenerationsPerMonth: 3,
      aiAutocomplete: false,
      dialogueFeedback: false,
      characterChat: true,
      aiPrioritySpeed: false,
      
      // Telegram Bot
      telegramLinking: true,
      telegramViewScripts: true,
      telegramViewCharacters: true,
      telegramChatMessagesPerDay: 30,
      telegramConversationHistory: false,
      
      // Collaboration
      collaboration: false,
      maxCollaborators: 0,
      rolePermissions: false,
      commentSystem: false,
      versionHistory: false,
      
      // Extras
      prioritySupport: false,
      earlyAccess: false,
      customAIModel: false,
      apiAccess: false,
    },
    featureList: [
      '1 script at a time',
      'Industry-standard formatting',
      'Export to PDF',
      'Auto-save',
      'Scene generation (3/month)',
      'Telegram bot: /link, /scripts, /characters',
      'Character chat: 30 messages/day',
    ],
    limitations: [
      'No AI autocomplete',
      'No dialogue feedback',
      'No collaboration',
      'No version history',
      'No backups',
    ]
  },
  starter: {
    id: 'starter',
    name: 'Starter',
    description: 'Perfect for individual creators',
    priceMonthlyMWK: Math.round(9.99 * USD_TO_MWK),
    priceYearlyMWK: Math.round(99 * USD_TO_MWK),
    priceMonthlyUSD: 9.99,
    priceYearlyUSD: 99,
    currency: 'MWK',
    features: {
      // Script Writing
      maxScripts: 5,
      industryFormatting: true,
      exportFormats: ['PDF', 'TXT'],
      autoSave: true,
      weeklyBackup: false,
      
      // AI Features
      sceneGenerationsPerMonth: 50,
      aiAutocomplete: true,
      dialogueFeedback: false,
      characterChat: true,
      aiPrioritySpeed: false,
      
      // Telegram Bot
      telegramLinking: true,
      telegramViewScripts: true,
      telegramViewCharacters: true,
      telegramChatMessagesPerDay: 100,
      telegramConversationHistory: true,
      
      // Collaboration
      collaboration: true,
      maxCollaborators: 1,
      rolePermissions: false,
      commentSystem: true,
      versionHistory: true,
      
      // Extras
      prioritySupport: false,
      earlyAccess: false,
      customAIModel: false,
      apiAccess: false,
    },
    featureList: [
      '5 scripts',
      'Industry-standard formatting',
      'Export to PDF, TXT',
      'Auto-save',
      'Scene generation (50/month)',
      'AI autocomplete for scenes',
      'Telegram bot with history',
      'Character chat: 100 messages/day',
      'Basic collaboration (1 seat)',
      'Comment system',
      'Version history (7 days)',
    ],
    limitations: [
      'No dialogue feedback',
      'Limited scripts',
      'Standard AI speed',
      'No weekly backups',
    ]
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    description: 'For serious writers and teams',
    priceMonthlyMWK: Math.round(19.99 * USD_TO_MWK),
    priceYearlyMWK: Math.round(199 * USD_TO_MWK),
    priceMonthlyUSD: 19.99,
    priceYearlyUSD: 199,
    currency: 'MWK',
    features: {
      // Script Writing
      maxScripts: -1,
      industryFormatting: true,
      exportFormats: ['PDF', 'TXT', 'FDX'],
      autoSave: true,
      weeklyBackup: true,
      
      // AI Features
      sceneGenerationsPerMonth: 200,
      aiAutocomplete: true,
      dialogueFeedback: true,
      characterChat: true,
      aiPrioritySpeed: true,
      
      // Telegram Bot
      telegramLinking: true,
      telegramViewScripts: true,
      telegramViewCharacters: true,
      telegramChatMessagesPerDay: -1,
      telegramConversationHistory: true,
      
      // Collaboration
      collaboration: true,
      maxCollaborators: 3,
      rolePermissions: true,
      commentSystem: true,
      versionHistory: true,
      
      // Extras
      prioritySupport: true,
      earlyAccess: true,
      customAIModel: false,
      apiAccess: true,
    },
    featureList: [
      'UNLIMITED scripts',
      'Industry-standard formatting',
      'Export to PDF, TXT, Final Draft (FDX)',
      'Auto-save + weekly backup',
      'Scene generation (200/month)',
      'AI autocomplete for scenes',
      'Dialogue feedback scoring',
      'UNLIMITED character chat',
      'Priority AI response speed',
      'Full conversation history',
      'Collaboration (3 seats)',
      'Role-based permissions',
      'Comment system',
      'Version history (30 days)',
      'Priority email support',
      'Early access to features',
      'API access (rate limited)',
    ],
    limitations: [
      'Limited API rate',
      'No custom AI model',
    ]
  },
  studio: {
    id: 'studio',
    name: 'Studio',
    description: 'For production teams and agencies',
    priceMonthlyMWK: Math.round(35 * USD_TO_MWK),
    priceYearlyMWK: Math.round(350 * USD_TO_MWK),
    priceMonthlyUSD: 35,
    priceYearlyUSD: 350,
    currency: 'MWK',
    features: {
      // Script Writing
      maxScripts: -1,
      industryFormatting: true,
      exportFormats: ['PDF', 'TXT', 'FDX', 'DOCX'],
      autoSave: true,
      weeklyBackup: true,
      
      // AI Features
      sceneGenerationsPerMonth: -1,
      aiAutocomplete: true,
      dialogueFeedback: true,
      characterChat: true,
      aiPrioritySpeed: true,
      
      // Telegram Bot
      telegramLinking: true,
      telegramViewScripts: true,
      telegramViewCharacters: true,
      telegramChatMessagesPerDay: -1,
      telegramConversationHistory: true,
      
      // Collaboration
      collaboration: true,
      maxCollaborators: 5,
      rolePermissions: true,
      commentSystem: true,
      versionHistory: true,
      
      // Extras
      prioritySupport: true,
      earlyAccess: true,
      customAIModel: true,
      apiAccess: true,
      dedicatedSupport: true,
      customBranding: true,
    },
    featureList: [
      'UNLIMITED scripts',
      'Industry-standard formatting',
      'Export to PDF, TXT, FDX, DOCX',
      'Auto-save + weekly backup',
      'UNLIMITED scene generation',
      'AI autocomplete for scenes',
      'Dialogue feedback scoring',
      'UNLIMITED character chat',
      'Priority AI response speed',
      'Full conversation history',
      'Collaboration (5 seats + $5/seat)',
      'Role-based permissions',
      'Comment system',
      'Version history (90 days)',
      'Dedicated support + onboarding',
      'Early access to features',
      'Full API access',
      'Custom AI model selection',
      'Custom branding on exports',
    ],
    limitations: []
  }
};

// Initialize payments database tables
export function initPaymentsDb() {
  // Subscription plans
  db.run(`
    CREATE TABLE IF NOT EXISTS subscription_plans (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      price_monthly_mwk INTEGER NOT NULL,
      price_yearly_mwk INTEGER NOT NULL,
      price_monthly_usd INTEGER NOT NULL,
      price_yearly_usd INTEGER NOT NULL,
      currency TEXT DEFAULT 'MWK',
      features TEXT,
      feature_list TEXT,
      limitations TEXT,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // User subscriptions
  db.run(`
    CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE,
      plan_id TEXT NOT NULL DEFAULT 'free',
      status TEXT DEFAULT 'active',
      billing_cycle TEXT DEFAULT 'monthly',
      current_period_start DATETIME DEFAULT CURRENT_TIMESTAMP,
      current_period_end DATETIME,
      cancelled_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Payments table
  db.run(`
    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      plan_id TEXT NOT NULL,
      amount INTEGER NOT NULL,
      currency TEXT DEFAULT 'MWK',
      status TEXT DEFAULT 'pending',
      billing_cycle TEXT DEFAULT 'monthly',
      tx_ref TEXT UNIQUE,
      paychangu_tx_id TEXT,
      paychangu_checkout_url TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      completed_at DATETIME,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // AI usage tracking (monthly)
  db.run(`
    CREATE TABLE IF NOT EXISTS ai_usage (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      month_year TEXT NOT NULL,
      scene_generations INTEGER DEFAULT 0,
      ai_autocomplete_calls INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(user_id, month_year)
    )
  `);

  // Telegram daily usage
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

  // Migrations for databases created before the current schema
  for (const migration of [
    "ALTER TABLE subscriptions ADD COLUMN cancel_at_period_end INTEGER DEFAULT 0",
    "ALTER TABLE ai_usage ADD COLUMN ai_autocomplete_calls INTEGER DEFAULT 0",
    "ALTER TABLE payments ADD COLUMN plan_id TEXT",
    "ALTER TABLE payments ADD COLUMN billing_cycle TEXT DEFAULT 'monthly'",
    "ALTER TABLE payments ADD COLUMN tx_ref TEXT",
    "ALTER TABLE payments ADD COLUMN paychangu_tx_id TEXT",
    "ALTER TABLE payments ADD COLUMN paychangu_checkout_url TEXT",
  ]) {
    try { db.run(migration); } catch { /* Column already exists - fine */ }
  }
  try { db.run("CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_tx_ref ON payments(tx_ref) WHERE tx_ref IS NOT NULL"); } catch {}

  // Insert default plans if not exist
  const existingPlans = db.query('SELECT COUNT(*) as count FROM subscription_plans').get() as any;
  if (!existingPlans || existingPlans.count === 0) {
    for (const [id, plan] of Object.entries(PRICING_PLANS)) {
      db.run(`
        INSERT INTO subscription_plans (
          id, name, description, 
          price_monthly_mwk, price_yearly_mwk,
          price_monthly_usd, price_yearly_usd,
          currency, features, feature_list, limitations
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        id,
        plan.name,
        plan.description,
        plan.priceMonthlyMWK,
        plan.priceYearlyMWK,
        plan.priceMonthlyUSD,
        plan.priceYearlyUSD,
        plan.currency,
        JSON.stringify(plan.features),
        JSON.stringify(plan.featureList),
        JSON.stringify(plan.limitations),
      ]);
    }
  } else {
    // Update existing plans with new pricing/features
    for (const [id, plan] of Object.entries(PRICING_PLANS)) {
      db.run(`
        UPDATE subscription_plans SET
          name = ?, description = ?,
          price_monthly_mwk = ?, price_yearly_mwk = ?,
          price_monthly_usd = ?, price_yearly_usd = ?,
          currency = ?, features = ?, feature_list = ?, limitations = ?
        WHERE id = ?
      `, [
        plan.name,
        plan.description,
        plan.priceMonthlyMWK,
        plan.priceYearlyMWK,
        plan.priceMonthlyUSD,
        plan.priceYearlyUSD,
        plan.currency,
        JSON.stringify(plan.features),
        JSON.stringify(plan.featureList),
        JSON.stringify(plan.limitations),
        id,
      ]);
    }
  }

  // Create default free subscription for all users without one
  db.run(`
    INSERT INTO subscriptions (id, user_id, plan_id, status, current_period_end)
    SELECT 'sub_' || id, id, 'free', 'active', datetime('now', '+100 years')
    FROM users 
    WHERE id NOT IN (SELECT user_id FROM subscriptions)
  `);

  // Migrations for databases created before the current schema
  for (const migration of [
    'ALTER TABLE subscriptions ADD COLUMN cancel_at_period_end INTEGER DEFAULT 0',
    'ALTER TABLE ai_usage ADD COLUMN ai_autocomplete_calls INTEGER DEFAULT 0',
  ]) {
    try {
      db.run(migration);
    } catch {
      // Column already exists - fine
    }
  }

  console.log('Payments database initialized');
}

// Get all subscription plans
export function getPlans() {
  const plans = db.query('SELECT * FROM subscription_plans WHERE is_active = 1').all();
  return plans.map((p: any) => ({
    ...p,
    features: JSON.parse(p.features || '{}'),
    featureList: JSON.parse(p.feature_list || '[]'),
    limitations: JSON.parse(p.limitations || '[]'),
  }));
}

// Get user's active subscription
export function getUserSubscription(userId: string) {
  let subscription = db.query(`
    SELECT s.*, sp.name, sp.description, sp.features, sp.feature_list, sp.limitations,
           sp.price_monthly_mwk, sp.price_yearly_mwk,
           sp.price_monthly_usd, sp.price_yearly_usd
    FROM subscriptions s
    JOIN subscription_plans sp ON s.plan_id = sp.id
    WHERE s.user_id = ?
  `).get(userId) as any;

  if (!subscription) {
    // Create free subscription
    const subId = `sub_${Date.now()}_${userId.substring(0, 8)}`;
    db.run(`
      INSERT INTO subscriptions (id, user_id, plan_id, status, current_period_end)
      VALUES (?, ?, 'free', 'active', datetime('now', '+100 years'))
    `, [subId, userId]);
    
    subscription = {
      plan_id: 'free',
      status: 'active',
      features: JSON.stringify(PRICING_PLANS.free.features),
      feature_list: JSON.stringify(PRICING_PLANS.free.featureList),
      limitations: JSON.stringify(PRICING_PLANS.free.limitations),
    };
  }

  return {
    ...subscription,
    features: JSON.parse(subscription.features || '{}'),
    featureList: JSON.parse(subscription.feature_list || '[]'),
    limitations: JSON.parse(subscription.limitations || '[]'),
  };
}

// Initiate payment via PayChangu Standard Checkout
export async function initiatePayment(params: {
  userId: string;
  planId: string;
  billingCycle?: 'monthly' | 'yearly';
  email: string;
  amount?: number;
  currency?: string;
}) {
  const { userId, planId, billingCycle = 'monthly', email } = params;
  const plan = PRICING_PLANS[planId as keyof typeof PRICING_PLANS];
  if (!plan) return { error: 'Invalid plan' };

  const amount = billingCycle === 'yearly' ? plan.priceYearlyMWK : plan.priceMonthlyMWK;
  const amountUSD = billingCycle === 'yearly' ? plan.priceYearlyUSD : plan.priceMonthlyUSD;
  const txRef = `SF-${Date.now()}-${userId.substring(0, 8)}`;

  if (!PAYCHANGU_SECRET_KEY) {
    db.run(`
      INSERT INTO payments (user_id, tier, plan_id, amount, currency, status, billing_cycle, tx_ref, duration_months)
      VALUES (?, ?, ?, ?, 'MWK', 'pending', ?, ?, ?)
    `, [userId, planId, planId, amount, billingCycle, txRef, billingCycle === 'yearly' ? 12 : 1]);
    return {
      tx_ref: txRef,
      checkout_url: `${PUBLIC_URL}/pricing?test=1&ref=${txRef}`,
      amount,
      amount_usd: amountUSD,
      currency: 'MWK',
      test_mode: true,
      message: 'Test mode - PayChangu not configured',
    };
  }

  try {
    const response = await fetch(`${PAYCHANGU_BASE_URL}/payment`, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${PAYCHANGU_SECRET_KEY}`,
      },
      body: JSON.stringify({
        amount,
        currency: 'MWK',
        email,
        first_name: email.split('@')[0] || 'User',
        last_name: 'User',
        tx_ref: txRef,
        callback_url: `${PUBLIC_URL}/api/payments/webhook`,
        return_url: `${PUBLIC_URL}/pricing?success=1&ref=${txRef}`,
        customization: {
          title: `ScriptFlow ${plan.name}`,
          description: `${billingCycle === 'yearly' ? 'Annual' : 'Monthly'} ${plan.name} Subscription`,
        },
        meta: { user_id: userId, plan_id: planId, billing_cycle: billingCycle },
      }),
    });

    const data: any = await response.json();
    const checkoutUrl = data?.data?.checkout_url || data?.checkout_url;

    if (data.status === 'success' && checkoutUrl) {
      db.run(`
        INSERT INTO payments (user_id, tier, plan_id, amount, currency, status, billing_cycle, tx_ref, paychangu_tx_id, paychangu_checkout_url, duration_months)
        VALUES (?, ?, ?, ?, 'MWK', 'pending', ?, ?, ?, ?, ?)
      `, [userId, planId, planId, amount, billingCycle, txRef, data?.data?.tx_ref || txRef, checkoutUrl, billingCycle === 'yearly' ? 12 : 1]);

      return { success: true, tx_ref: txRef, checkout_url: checkoutUrl, amount, currency: 'MWK' };
    }

    console.error('PayChangu initiate failed:', JSON.stringify(data));
    return { error: data?.message || data?.error || 'Payment initiation failed' };
  } catch (error: any) {
    console.error('PayChangu error:', error);
    return { error: 'Payment service unavailable' };
  }
}

export function handleSuccessfulPayment(txRef: string, data: any) {
  const payment = db.query('SELECT * FROM payments WHERE tx_ref = ?').get(txRef) as any;
  if (!payment) {
    console.error('Payment not found for txRef:', txRef);
    return false;
  }

  const planId = payment.plan_id || payment.tier || 'starter';
  const billingCycle = payment.billing_cycle || 'monthly';
  const periodExpr = billingCycle === 'yearly' ? "datetime('now', '+12 months')" : "datetime('now', '+1 month')";

  db.run(`UPDATE payments SET status = 'success', completed_at = datetime('now') WHERE tx_ref = ?`, [txRef]);

  // Ensure a subscription row exists, then activate it
  const existing = db.query('SELECT id FROM subscriptions WHERE user_id = ?').get(payment.user_id) as any;
  if (!existing) {
    const subId = `sub_${Date.now()}_${String(payment.user_id).substring(0, 8)}`;
    db.run(`
      INSERT INTO subscriptions (id, user_id, plan_id, status, billing_cycle, current_period_start, current_period_end, cancel_at_period_end)
      VALUES (?, ?, ?, 'active', ?, datetime('now'), ${periodExpr}, 0)
    `, [subId, payment.user_id, planId, billingCycle]);
  } else {
    db.run(`
      UPDATE subscriptions SET 
        plan_id = ?,
        status = 'active',
        billing_cycle = ?,
        current_period_start = datetime('now'),
        current_period_end = ${periodExpr},
        updated_at = datetime('now'),
        cancelled_at = NULL,
        cancel_at_period_end = 0
      WHERE user_id = ?
    `, [planId, billingCycle, payment.user_id]);
  }

  console.log(`Payment ${txRef} completed for user ${payment.user_id}`);
  return true;
}

// Verify webhook signature from PayChangu
export function verifyWebhookSignature(signature: string, payload: string): boolean {
  if (!PAYCHANGU_WEBHOOK_SECRET) return true; // Skip in test mode
  
  const expectedSignature = createHmac('sha256', PAYCHANGU_WEBHOOK_SECRET)
    .update(payload)
    .digest('hex');
  
  return signature === expectedSignature;
}

// Handle PayChangu webhook
export async function handlePaymentWebhook(c: Context) {
  const signature = c.req.header('Signature') || c.req.header('X-PayChangu-Signature') || '';
  const payload = await c.req.text();
  
  // Verify signature
  if (!verifyWebhookSignature(signature, payload)) {
    console.error('Invalid webhook signature');
    return c.json({ error: 'Invalid signature' }, 401);
  }

  const body = JSON.parse(payload);
  const { tx_ref, status, reference, event_type } = body;

  console.log('PayChangu webhook:', { tx_ref, status, reference, event_type });

  // Find payment by tx_ref
  const payment = db.query('SELECT * FROM payments WHERE tx_ref = ?').get(tx_ref) as any;
  
  if (!payment) {
    console.error('Payment not found:', tx_ref);
    return c.json({ received: true, error: 'Payment not found' });
  }

  if (status === 'success' || event_type === 'api.charge.payment') {
    const plan = PRICING_PLANS[payment.plan_id as keyof typeof PRICING_PLANS];
    const durationMonths = payment.billing_cycle === 'yearly' ? 12 : 1;
    
    // Update payment status
    db.run(`
      UPDATE payments SET status = 'success', completed_at = datetime('now')
      WHERE tx_ref = ?
    `, [tx_ref]);

    // Update subscription
    const periodEnd = durationMonths === 12 
      ? "datetime('now', '+12 months')"
      : "datetime('now', '+1 month')";

    db.run(`
      UPDATE subscriptions SET 
        plan_id = ?,
        status = 'active',
        billing_cycle = ?,
        current_period_start = datetime('now'),
        current_period_end = ${periodEnd},
        updated_at = datetime('now'),
        cancelled_at = NULL
      WHERE user_id = ?
    `, [payment.plan_id, payment.billing_cycle, payment.user_id]);

    console.log(`Payment ${tx_ref} completed for user ${payment.user_id}`);
  }

  return c.json({ received: true });
}

// Verify transaction status
export async function verifyTransaction(txRef: string) {
  const payment = db.query('SELECT * FROM payments WHERE tx_ref = ?').get(txRef) as any;
  
  if (!payment) {
    return { status: 'not_found' };
  }

  return { status: payment.status, payment };
}

// Check if user can use a feature
export function canUseFeature(userId: string, feature: string): { allowed: boolean; reason?: string; limit?: number; used?: number } {
  const subscription = getUserSubscription(userId);
  const tier = subscription.plan_id || 'free';
  const plan = PRICING_PLANS[tier as keyof typeof PRICING_PLANS] || PRICING_PLANS.free;

  switch (feature) {
    case 'create_script': {
      if (plan.features.maxScripts === -1) return { allowed: true };
      
      const scripts = db.query('SELECT COUNT(*) as count FROM scripts WHERE user_id = ?').get(userId) as any;
      if (scripts.count >= plan.features.maxScripts) {
        const tierNames = { free: 'Starter', starter: 'Pro', pro: 'Studio' };
        return { 
          allowed: false, 
          reason: `${plan.name} limited to ${plan.features.maxScripts} scripts. Upgrade to ${tierNames[tier as keyof typeof tierNames] || 'Pro'} for unlimited scripts.`,
          limit: plan.features.maxScripts,
          used: scripts.count,
        };
      }
      return { allowed: true };
    }

    case 'scene_generation': {
      if (plan.features.sceneGenerationsPerMonth === -1) return { allowed: true };
      
      const monthYear = new Date().toISOString().slice(0, 7);
      const usage = db.query(`
        SELECT scene_generations FROM ai_usage WHERE user_id = ? AND month_year = ?
      `).get(userId, monthYear) as any;

      const used = usage?.scene_generations || 0;
      if (used >= plan.features.sceneGenerationsPerMonth) {
        const tierNames = { free: 'Starter', starter: 'Pro', pro: 'Studio' };
        return { 
          allowed: false, 
          reason: `${plan.name} limited to ${plan.features.sceneGenerationsPerMonth} scene generations/month. Upgrade to ${tierNames[tier as keyof typeof tierNames] || 'Pro'} for more.`,
          limit: plan.features.sceneGenerationsPerMonth,
          used,
        };
      }
      return { allowed: true, limit: plan.features.sceneGenerationsPerMonth, used };
    }

    case 'telegram_chat': {
      if (plan.features.telegramChatMessagesPerDay === -1) return { allowed: true };
      
      const today = new Date().toISOString().slice(0, 10);
      const link = db.query('SELECT telegram_id FROM telegram_links WHERE user_id = ?').get(userId) as any;
      if (!link) return { allowed: true };

      const usage = db.query(`
        SELECT chat_messages FROM telegram_daily_usage WHERE telegram_id = ? AND usage_date = ?
      `).get(link.telegram_id, today) as any;

      const used = usage?.chat_messages || 0;
      if (used >= plan.features.telegramChatMessagesPerDay) {
        const tierNames = { free: 'Starter', starter: 'Pro', pro: 'Studio' };
        return { 
          allowed: false, 
          reason: `Daily message limit reached (${plan.features.telegramChatMessagesPerDay}). Upgrade to ${tierNames[tier as keyof typeof tierNames] || 'Pro'} for unlimited chat!`,
          limit: plan.features.telegramChatMessagesPerDay,
          used,
        };
      }
      return { allowed: true, limit: plan.features.telegramChatMessagesPerDay, used };
    }

    case 'collaboration': {
      if (!plan.features.collaboration) {
        return { 
          allowed: false, 
          reason: 'Collaboration requires Starter plan or higher. Upgrade to collaborate on scripts.',
        };
      }
      
      // Check collaborator count if applicable
      if (plan.features.maxCollaborators > 0) {
        const collabCount = db.query(`
          SELECT COUNT(*) as count FROM script_collaborators WHERE script_id IN (
            SELECT id FROM scripts WHERE user_id = ?
          )
        `).get(userId) as any;
        
        if (collabCount.count >= plan.features.maxCollaborators) {
          return {
            allowed: false,
            reason: `${plan.name} allows up to ${plan.features.maxCollaborators} collaborator${plan.features.maxCollaborators > 1 ? 's' : ''}. Upgrade for more seats.`,
            limit: plan.features.maxCollaborators,
            used: collabCount.count,
          };
        }
      }
      return { allowed: true };
    }

    case 'add_collaborator': {
      if (!plan.features.collaboration) {
        return { 
          allowed: false, 
          reason: 'Collaboration requires Starter plan or higher. Upgrade to add collaborators.',
        };
      }
      
      if (plan.features.maxCollaborators > 0) {
        const collabCount = db.query(`
          SELECT COUNT(*) as count FROM script_collaborators WHERE script_id IN (
            SELECT id FROM scripts WHERE user_id = ?
          )
        `).get(userId) as any;
        
        if (collabCount.count >= plan.features.maxCollaborators) {
          return {
            allowed: false,
            reason: `${plan.name} allows up to ${plan.features.maxCollaborators} collaborator${plan.features.maxCollaborators > 1 ? 's' : ''}. Upgrade for more seats.`,
            limit: plan.features.maxCollaborators,
            used: collabCount.count,
          };
        }
      }
      return { allowed: true };
    }

    case 'ai_autocomplete': {
      if (!plan.features.aiAutocomplete) {
        return { 
          allowed: false, 
          reason: 'AI Autocomplete requires Starter plan or higher. Upgrade for AI-powered scene completion.',
        };
      }
      return { allowed: true };
    }

    case 'dialogue_feedback': {
      if (!plan.features.dialogueFeedback) {
        return { 
          allowed: false, 
          reason: 'Dialogue Feedback requires Pro plan or higher. Upgrade for AI dialogue scoring.',
        };
      }
      return { allowed: true };
    }

    case 'weekly_backup': {
      if (!plan.features.weeklyBackup) {
        return { 
          allowed: false, 
          reason: 'Weekly backup requires Pro plan or higher. Upgrade for automatic backups.',
        };
      }
      return { allowed: true };
    }

    case 'api_access': {
      if (!plan.features.apiAccess) {
        return { 
          allowed: false, 
          reason: 'API access requires Pro plan or higher. Upgrade for API access.',
        };
      }
      return { allowed: true };
    }

    case 'custom_ai_model': {
      if (!plan.features.customAIModel) {
        return { 
          allowed: false, 
          reason: 'Custom AI model selection requires Studio plan. Upgrade for model flexibility.',
        };
      }
      return { allowed: true };
    }

    case 'priority_speed': {
      if (!plan.features.aiPrioritySpeed) {
        return { 
          allowed: false, 
          reason: 'Priority AI speed requires Pro plan or higher. Upgrade for faster responses.',
        };
      }
      return { allowed: true };
    }

    default:
      return { allowed: true };
  }
}

// Increment usage counter
export function incrementUsage(userId: string, feature: string) {
  const monthYear = new Date().toISOString().slice(0, 7);

  switch (feature) {
    case 'scene_generation':
      db.run(`
        INSERT INTO ai_usage (user_id, month_year, scene_generations)
        VALUES (?, ?, 1)
        ON CONFLICT(user_id, month_year) DO UPDATE SET 
          scene_generations = scene_generations + 1,
          updated_at = datetime('now')
      `, [userId, monthYear]);
      break;

    case 'ai_autocomplete':
      db.run(`
        INSERT INTO ai_usage (user_id, month_year, ai_autocomplete_calls)
        VALUES (?, ?, 1)
        ON CONFLICT(user_id, month_year) DO UPDATE SET 
          ai_autocomplete_calls = ai_autocomplete_calls + 1,
          updated_at = datetime('now')
      `, [userId, monthYear]);
      break;

    case 'ai_chat':
      db.run(`
        INSERT INTO ai_usage (user_id, month_year, ai_autocomplete_calls)
        VALUES (?, ?, 1)
        ON CONFLICT(user_id, month_year) DO UPDATE SET 
          ai_autocomplete_calls = ai_autocomplete_calls + 1,
          updated_at = datetime('now')
      `, [userId, monthYear]);
      break;
  }
}

// Increment Telegram daily usage
export function incrementTelegramUsage(telegramId: string): { allowed: boolean; reason?: string } {
  const today = new Date().toISOString().slice(0, 10);

  // Get user's subscription tier
  const link = db.query('SELECT user_id FROM telegram_links WHERE telegram_id = ?').get(telegramId) as any;
  if (!link) return { allowed: true };

  const subscription = getUserSubscription(link.user_id);
  const tier = subscription.plan_id || 'free';
  const plan = PRICING_PLANS[tier as keyof typeof PRICING_PLANS] || PRICING_PLANS.free;

  // Unlimited for premium
  if (plan.features.telegramChatMessagesPerDay === -1) {
    return { allowed: true };
  }

  // Check current usage
  const usage = db.query(`
    SELECT chat_messages FROM telegram_daily_usage WHERE telegram_id = ? AND usage_date = ?
  `).get(telegramId, today) as any;

  const used = usage?.chat_messages || 0;

  if (used >= plan.features.telegramChatMessagesPerDay) {
    return { 
      allowed: false, 
      reason: `Daily message limit reached (${plan.features.telegramChatMessagesPerDay}). Upgrade to Pro for unlimited chat!`,
    };
  }

  // Increment usage
  db.run(`
    INSERT INTO telegram_daily_usage (telegram_id, usage_date, chat_messages)
    VALUES (?, ?, 1)
    ON CONFLICT(telegram_id, usage_date) DO UPDATE SET chat_messages = chat_messages + 1
  `, [telegramId, today]);

  return { allowed: true };
}

// Get usage stats for user
export function getUsageStats(userId: string) {
  const monthYear = new Date().toISOString().slice(0, 7);
  const today = new Date().toISOString().slice(0, 10);

  const aiUsage = db.query(`
    SELECT scene_generations, ai_autocomplete_calls FROM ai_usage 
    WHERE user_id = ? AND month_year = ?
  `).get(userId, monthYear) as any;

  const link = db.query('SELECT telegram_id FROM telegram_links WHERE user_id = ?').get(userId) as any;
  let telegramUsage = 0;
  if (link) {
    const tgUse = db.query(`
      SELECT chat_messages FROM telegram_daily_usage WHERE telegram_id = ? AND usage_date = ?
    `).get(link.telegram_id, today) as any;
    telegramUsage = tgUse?.chat_messages || 0;
  }

  const scripts = db.query('SELECT COUNT(*) as count FROM scripts WHERE user_id = ?').get(userId) as any;

  return {
    scripts: scripts.count || 0,
    sceneGenerations: aiUsage?.scene_generations || 0,
    aiAutocompleteCalls: aiUsage?.ai_autocomplete_calls || 0,
    telegramMessagesToday: telegramUsage,
  };
}
