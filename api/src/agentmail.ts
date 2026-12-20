/**
 * ScriptFlow Password Reset Email via AgentMail
 * This script sends password reset emails using AgentMail API
 */

const AGENTMAIL_API_KEY = process.env.AGENTMAIL_API_KEY || '';
const AGENTMAIL_API_URL = 'https://api.agentmail.to';
const AGENTMAIL_INBOX = process.env.AGENTMAIL_INBOX || 'successfultour329@agentmail.to';

interface AgentMailResponse {
  success: boolean;
  message?: string;
  error?: string;
}

async function sendEmail(
  toEmail: string,
  subject: string,
  textContent: string,
  htmlContent?: string
): Promise<AgentMailResponse> {
  if (!AGENTMAIL_API_KEY) {
    console.error('[AgentMail] API key not configured');
    return { success: false, error: 'Email service not configured' };
  }

  try {
    const payload: any = {
      to: [toEmail],
      subject,
      text: textContent,
    };
    if (htmlContent) payload.html = htmlContent;

    const response = await fetch(`${AGENTMAIL_API_URL}/v0/inboxes/${encodeURIComponent(AGENTMAIL_INBOX)}/messages/send`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${AGENTMAIL_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (response.ok || response.status === 201) {
      console.log(`[AgentMail] Email sent to ${toEmail}: ${subject}`);
      return { success: true, message: 'Email sent successfully' };
    } else {
      const errorText = await response.text();
      console.error(`[AgentMail] Failed to send email: ${response.status} - ${errorText}`);
      return { success: false, error: `Failed to send email: ${response.status}` };
    }
  } catch (error: any) {
    console.error('[AgentMail] Error sending email:', error.message);
    return { success: false, error: error.message };
  }
}

async function sendScriptBackupEmail(
  toEmail: string,
  scriptTitle: string,
  scriptContent: string,
  scriptId: string,
  origin: string
): Promise<AgentMailResponse> {
  const safeTitle = scriptTitle || 'Untitled Script';
  const subject = `ScriptFlow Backup: ${safeTitle}`;

  let contentText = scriptContent || '';
  try {
    const parsed = JSON.parse(scriptContent);
    if (Array.isArray(parsed)) {
      contentText = parsed.map((b: any) => {
        const type = b?.type ? `[${String(b.type).toUpperCase()}]` : '';
        const t = b?.text ?? b?.content ?? '';
        return type ? `${type}\n${t}` : String(t);
      }).join('\n\n');
    } else if (typeof parsed === 'string') {
      contentText = parsed;
    }
  } catch {
    // keep raw content
  }

  const textContent = `ScriptFlow backup for "${safeTitle}"\n\nScript ID: ${scriptId}\nBackup time: ${new Date().toISOString()}\nOpen in ScriptFlow: ${origin}/editor?id=${scriptId}\n\n--- SCRIPT CONTENT ---\n\n${contentText}\n\n--- END ---\n\nYou can copy this content and re-upload/import it into ScriptFlow if needed.`;

  const esc = (s: string) => String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const htmlContent = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: Arial, sans-serif; line-height:1.6; color:#333; max-width:700px; margin:0 auto; padding:20px;">
  <div style="background:#f9f9f9; border-radius:10px; padding:24px; border:1px solid #ddd;">
    <h2 style="margin-top:0; color:#6366f1;">ScriptFlow Backup</h2>
    <p><strong>Script:</strong> ${esc(safeTitle)}</p>
    <p><strong>Script ID:</strong> ${esc(scriptId)}</p>
    <p><strong>Backup time:</strong> ${esc(new Date().toISOString())}</p>
    <p><a href="${origin}/editor?id=${encodeURIComponent(scriptId)}" style="display:inline-block;background:#6366f1;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none;font-weight:bold;">Open in ScriptFlow</a></p>
    <p>Keep this email as a backup. If your script is lost, you can copy the content below and upload it again.</p>
    <hr style="border:none;border-top:1px solid #ddd;margin:20px 0;" />
    <pre style="white-space:pre-wrap;word-break:break-word;background:#fff;border:1px solid #e5e7eb;border-radius:8px;padding:16px;font-size:13px;">${esc(textContent)}</pre>
  </div>
</body>
</html>`.trim();

  return sendEmail(toEmail, subject, textContent, htmlContent);
}

async function sendPasswordResetEmail(
  toEmail: string,
  resetUrl: string,
  origin: string
): Promise<AgentMailResponse> {
  if (!AGENTMAIL_API_KEY) {
    console.error('[AgentMail] API key not configured');
    return { success: false, error: 'Email service not configured' };
  }

  const subject = 'ScriptFlow Password Reset';
  
  const textContent = `
ScriptFlow Password Reset Request

Hello,

We received a request to reset your ScriptFlow password. Click the link below to create a new password:

${resetUrl}

This link expires in 1 hour.

If you didn't request this password reset, you can safely ignore this email.

Best regards,
The ScriptFlow Team
  `.trim();

  const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
    .container { background: #f9f9f9; border-radius: 10px; padding: 30px; border: 1px solid #ddd; }
    .header { text-align: center; margin-bottom: 30px; }
    .logo { font-size: 24px; font-weight: bold; color: #6366f1; }
    .button { display: inline-block; background: #6366f1; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; font-weight: bold; }
    .button:hover { background: #4f46e5; }
    .footer { margin-top: 30px; font-size: 12px; color: #666; text-align: center; }
    .warning { background: #fff3cd; padding: 10px; border-radius: 5px; font-size: 14px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="logo">ScriptFlow</div>
    </div>
    <h2>Password Reset Request</h2>
    <p>Hello,</p>
    <p>We received a request to reset your ScriptFlow password. Click the button below to create a new password:</p>
    <div style="text-align: center;">
      <a href="${resetUrl}" class="button">Reset Password</a>
    </div>
    <p>Or copy this link into your browser:</p>
    <p style="word-break: break-all; font-size: 12px; color: #666;">${resetUrl}</p>
    <div class="warning">
      ⚠️ This link expires in <strong>1 hour</strong>.
    </div>
    <p>If you didn't request this password reset, you can safely ignore this email. Your account is secure.</p>
    <div class="footer">
      <p>The ScriptFlow Team<br/>
      ${origin}</p>
    </div>
  </div>
</body>
</html>
  `.trim();

  try {
    const response = await fetch(`${AGENTMAIL_API_URL}/v0/inboxes/${encodeURIComponent(AGENTMAIL_INBOX)}/messages/send`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${AGENTMAIL_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        to: [toEmail],
        subject,
        text: textContent,
        html: htmlContent
      })
    });

    if (response.ok || response.status === 201) {
      console.log(`[AgentMail] Password reset email sent to ${toEmail}`);
      return { success: true, message: 'Email sent successfully' };
    } else {
      const errorText = await response.text();
      console.error(`[AgentMail] Failed to send email: ${response.status} - ${errorText}`);
      return { success: false, error: `Failed to send email: ${response.status}` };
    }
  } catch (error: any) {
    console.error('[AgentMail] Error sending email:', error.message);
    return { success: false, error: error.message };
  }
}

function waitlistInviteContent(inviteeName: string, origin: string) {
  const name = (inviteeName || '').trim();
  const hello = name ? `Hi ${name},` : 'Hi,';
  const url = `${origin.replace(/\/$/, '')}/signup`;
  const subject = 'Your ScriptFlow invitation is ready';

  const textContent = `${hello}

You're in — ScriptFlow is ready for you.

ScriptFlow is screenwriting software that helps you draft, develop and finish your scripts faster, with AI brainstorming, character tools, dialogue feedback, storyboards and production planning in one place.

Create your account here:
${url}

We can't wait to see what you write.

— The ScriptFlow Team`;

  const esc = (v: string) => String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const htmlContent = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#f6f7fb;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1f2937;">
  <div style="max-width:560px;margin:0 auto;padding:32px 20px;">
    <div style="text-align:center;margin-bottom:24px;">
      <span style="display:inline-block;background:#6366f1;color:#fff;font-weight:800;letter-spacing:-.02em;padding:10px 16px;border-radius:10px;font-size:18px;">ScriptFlow</span>
    </div>
    <div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:14px;padding:28px;">
      <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;">${esc(hello)}</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">You're in — <strong>ScriptFlow is ready for you.</strong></p>
      <p style="margin:0 0 20px;font-size:15px;line-height:1.6;">ScriptFlow is screenwriting software that helps you draft, develop and finish your scripts faster — with AI brainstorming, character tools, dialogue feedback, storyboards and production planning all in one place.</p>
      <p style="text-align:center;margin:0 0 20px;">
        <a href="${esc(url)}" style="display:inline-block;background:#6366f1;color:#ffffff;text-decoration:none;font-weight:700;padding:13px 26px;border-radius:10px;font-size:15px;">Create your account</a>
      </p>
      <p style="margin:0;font-size:15px;line-height:1.6;">We can't wait to see what you write.</p>
      <p style="margin:16px 0 0;font-size:15px;">— The ScriptFlow Team</p>
    </div>
    <p style="text-align:center;color:#9ca3af;font-size:12px;margin-top:20px;">If the button doesn't work, open ${esc(url)}</p>
  </div>
</body>
</html>`.trim();

  return { subject, textContent, htmlContent };
}

async function sendWaitlistInviteEmail(
  toEmail: string,
  inviteeName: string,
  origin: string
): Promise<AgentMailResponse> {
  const { subject, textContent, htmlContent } = waitlistInviteContent(inviteeName, origin);
  return sendEmail(toEmail, subject, textContent, htmlContent);
}

export { sendPasswordResetEmail, sendEmail, sendScriptBackupEmail, sendWaitlistInviteEmail, waitlistInviteContent };
