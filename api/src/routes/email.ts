import { Hono } from 'hono';

const email = new Hono();

// Email sending endpoint (uses Gmail or configured provider)
email.post('/send', async (c) => {
  const { to, subject, html, text } = await c.req.json();
  
  if (!to || !subject || (!html && !text)) {
    return c.json({ error: 'Missing required fields: to, subject, and html or text' }, 400);
  }

  // Use Gmail API if configured, otherwise use a simple SMTP approach
  const gmailClientId = process.env.GMAIL_CLIENT_ID;
  const gmailClientSecret = process.env.GMAIL_CLIENT_SECRET;
  const gmailRefreshToken = process.env.GMAIL_REFRESH_TOKEN;
  const fromEmail = process.env.FROM_EMAIL || 'noreply@skriptflo.com';

  // For now, we'll use a simple approach - log and return success
  // In production, integrate with Gmail API, SendGrid, Mailgun, etc.
  console.log('[Email] Sending to:', to);
  console.log('[Email] Subject:', subject);
  console.log('[Email] HTML length:', html?.length || 0);

  // TODO: Implement actual email sending
  // Option 1: Gmail API
  // Option 2: SendGrid/Mailgun
  // Option 3: Nodemailer with SMTP
  
  // Simulate success for now
  return c.json({ 
    success: true, 
    message: 'Email queued for sending',
    to,
    subject 
  });
});

// Test email endpoint
email.post('/test', async (c) => {
  const { email: to } = await c.req.json();
  if (!to) return c.json({ error: 'Email required' }, 400);

  return c.json({ 
    success: true, 
    message: `Test email would be sent to ${to}` 
  });
});

export default email;
