import { db } from './db';
import { randomUUID } from 'crypto';

// Parse user agent
function parseUserAgent(userAgent: string): { browser: string; os: string; deviceType: string } {
  const ua = userAgent.toLowerCase();
  
  // Browser detection
  let browser = 'Unknown';
  if (ua.includes('firefox')) browser = 'Firefox';
  else if (ua.includes('edg')) browser = 'Edge';
  else if (ua.includes('chrome')) browser = 'Chrome';
  else if (ua.includes('safari')) browser = 'Safari';
  else if (ua.includes('opera') || ua.includes('opr')) browser = 'Opera';
  
  // OS detection
  let os = 'Unknown';
  if (ua.includes('windows')) os = 'Windows';
  else if (ua.includes('mac os')) os = 'macOS';
  else if (ua.includes('linux')) os = 'Linux';
  else if (ua.includes('android')) os = 'Android';
  else if (ua.includes('ios') || ua.includes('iphone') || ua.includes('ipad')) os = 'iOS';
  
  // Device type
  let deviceType = 'Desktop';
  if (ua.includes('mobile') || ua.includes('android') || ua.includes('iphone')) deviceType = 'Mobile';
  else if (ua.includes('tablet') || ua.includes('ipad')) deviceType = 'Tablet';
  
  return { browser, os, deviceType };
}

// Track event
export function trackEvent(data: {
  eventType: string;
  pageUrl?: string;
  pageTitle?: string;
  referrer?: string;
  userAgent?: string;
  sessionId?: string;
  visitorId?: string;
  userId?: string;
  metadata?: string;
}) {
  const id = randomUUID();
  const { browser, os, deviceType } = parseUserAgent(data.userAgent || '');
  
  const stmt = db.query(`
    INSERT INTO analytics_events (
      id, event_type, page_url, page_title, referrer, user_agent,
      device_type, browser, os, session_id, visitor_id, user_id, metadata
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  
  stmt.run(
    id,
    data.eventType,
    data.pageUrl || '',
    data.pageTitle || '',
    data.referrer || '',
    data.userAgent || '',
    deviceType,
    browser,
    os,
    data.sessionId || '',
    data.visitorId || '',
    data.userId || null,
    data.metadata || null
  );
  
  return id;
}

// Update or create session
export function updateSession(visitorId: string, data: { userAgent?: string; country?: string }) {
  const { browser, os, deviceType } = parseUserAgent(data.userAgent || '');
  
  const existing = db.query('SELECT id FROM analytics_sessions WHERE visitor_id = ?').get(visitorId) as any;
  
  if (existing) {
    db.query(`
      UPDATE analytics_sessions 
      SET last_visit = CURRENT_TIMESTAMP, page_views = page_views + 1
      WHERE visitor_id = ?
    `).run(visitorId);
  } else {
    db.query(`
      INSERT INTO analytics_sessions (id, visitor_id, device_type, browser, os, country)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(randomUUID(), visitorId, deviceType, browser, os, data.country || 'Unknown');
  }
}

// Get analytics stats
export function getAnalyticsStats(days: number = 30) {
  const since = new Date();
  since.setDate(since.getDate() - days);
  const sinceStr = since.toISOString().replace('T', ' ').split('.')[0] ?? '';
  
  // Total page views
  const pageViews = db.query(`
    SELECT COUNT(*) as count FROM analytics_events 
    WHERE event_type = 'pageview' AND created_at >= ?
  `).get(sinceStr) as any;
  
  // Unique visitors
  const visitors = db.query(`
    SELECT COUNT(DISTINCT visitor_id) as count FROM analytics_events 
    WHERE created_at >= ?
  `).get(sinceStr) as any;
  
  // Sessions
  const sessions = db.query(`
    SELECT COUNT(*) as count FROM analytics_sessions 
    WHERE last_visit >= ?
  `).get(sinceStr) as any;
  
  // Top pages
  const topPages = db.query(`
    SELECT page_url, COUNT(*) as views 
    FROM analytics_events 
    WHERE event_type = 'pageview' AND created_at >= ?
    GROUP BY page_url 
    ORDER BY views DESC 
    LIMIT 10
  `).all(sinceStr) as any[];
  
  // Device breakdown
  const devices = db.query(`
    SELECT device_type, COUNT(*) as count 
    FROM analytics_events 
    WHERE created_at >= ?
    GROUP BY device_type
  `).all(sinceStr) as any[];
  
  // Browser breakdown
  const browsers = db.query(`
    SELECT browser, COUNT(*) as count 
    FROM analytics_events 
    WHERE created_at >= ?
    GROUP BY browser
  `).all(sinceStr) as any[];
  
  // Daily trend
  const daily = db.query(`
    SELECT DATE(created_at) as date, COUNT(*) as page_views, COUNT(DISTINCT visitor_id) as visitors
    FROM analytics_events
    WHERE created_at >= ?
    GROUP BY DATE(created_at)
    ORDER BY date DESC
    LIMIT 30
  `).all(sinceStr) as any[];
  
  return {
    pageViews: pageViews?.count || 0,
    uniqueVisitors: visitors?.count || 0,
    sessions: sessions?.count || 0,
    topPages: topPages.map((p: any) => ({ url: p.page_url, views: p.views })),
    deviceBreakdown: devices.map((d: any) => ({ device: d.device_type, count: d.count })),
    browserBreakdown: browsers.map((b: any) => ({ browser: b.browser, count: b.count })),
    dailyTrend: daily.map((d: any) => ({ date: d.date, pageViews: d.page_views, visitors: d.visitors }))
  };
}
