import { Hono } from 'hono';
import { db } from './db';
import { generateUserId } from './auth';

const enterprise = new Hono();

// ==================== ORGANIZATIONS (TENANT ISOLATION) ====================

// Create organization
enterprise.post('/api/enterprise/organizations', async (c) => {
  const { name, slug } = await c.req.json();
  const userId = c.get('userId');
  
  if (!name || !slug) {
    return c.json({ error: 'Name and slug are required' }, 400);
  }
  
  const orgId = generateUserId();
  
  db.prepare(`
    INSERT INTO organizations (id, name, slug)
    VALUES (?, ?, ?)
  `).run(orgId, name, slug);
  
  // Add creator as admin
  db.prepare(`
    INSERT INTO organization_members (id, organization_id, user_id, role, permissions)
    VALUES (?, ?, ?, 'admin', '["all"]')
  `).run(generateUserId(), orgId, userId);
  
  // Log audit
  db.prepare(`
    INSERT INTO audit_logs (id, organization_id, user_id, action, resource_type, resource_id, details)
    VALUES (?, ?, ?, 'create', 'organization', ?, ?)
  `).run(generateUserId(), orgId, userId, orgId, JSON.stringify({ name, slug }));
  
  return c.json({ id: orgId, name, slug });
});

// List user's organizations
enterprise.get('/api/enterprise/organizations', async (c) => {
  const userId = c.get('userId');
  
  const orgs = db.prepare(`
    SELECT o.*, om.role, om.permissions
    FROM organizations o
    JOIN organization_members om ON o.id = om.organization_id
    WHERE om.user_id = ?
    ORDER BY o.created_at DESC
  `).all(userId);
  
  return c.json(orgs);
});

// Get organization details
enterprise.get('/api/enterprise/organizations/:orgId', async (c) => {
  const { orgId } = c.params;
  const userId = c.get('userId');
  
  // Check membership
  const member = db.prepare(`
    SELECT * FROM organization_members WHERE organization_id = ? AND user_id = ?
  `).get(orgId, userId);
  
  if (!member) {
    return c.json({ error: 'Not a member of this organization' }, 403);
  }
  
  const org = db.prepare(`SELECT * FROM organizations WHERE id = ?`).get(orgId);
  const members = db.prepare(`
    SELECT om.*, u.email, u.full_name
    FROM organization_members om
    JOIN users u ON om.user_id = u.id
    WHERE om.organization_id = ?
  `).all(orgId);
  
  return c.json({ ...org, members, userRole: member.role });
});

// Update organization settings
enterprise.patch('/api/enterprise/organizations/:orgId', async (c) => {
  const { orgId } = c.params;
  const userId = c.get('userId');
  const body = await c.req.json();
  
  // Check admin role
  const member = db.prepare(`
    SELECT * FROM organization_members WHERE organization_id = ? AND user_id = ? AND role = 'admin'
  `).get(orgId, userId);
  
  if (!member) {
    return c.json({ error: 'Admin access required' }, 403);
  }
  
  const updates = [];
  const values = [];
  
  if (body.name) {
    updates.push('name = ?');
    values.push(body.name);
  }
  if (body.settings) {
    updates.push('settings = ?');
    values.push(JSON.stringify(body.settings));
  }
  
  if (updates.length > 0) {
    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(orgId);
    db.prepare(`UPDATE organizations SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  }
  
  // Audit log
  db.prepare(`
    INSERT INTO audit_logs (id, organization_id, user_id, action, resource_type, resource_id, details)
    VALUES (?, ?, ?, 'update', 'organization', ?, ?)
  `).run(generateUserId(), orgId, userId, orgId, JSON.stringify(body));
  
  return c.json({ success: true });
});

// Invite member to organization
enterprise.post('/api/enterprise/organizations/:orgId/members', async (c) => {
  const { orgId } = c.params;
  const userId = c.get('userId');
  const { email, role = 'member', permissions = [] } = await c.req.json();
  
  // Check admin role
  const member = db.prepare(`
    SELECT * FROM organization_members WHERE organization_id = ? AND user_id = ? AND role = 'admin'
  `).get(orgId, userId);
  
  if (!member) {
    return c.json({ error: 'Admin access required' }, 403);
  }
  
  // Find user by email
  const invitee = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
  if (!invitee) {
    return c.json({ error: 'User not found' }, 404);
  }
  
  db.prepare(`
    INSERT OR REPLACE INTO organization_members (id, organization_id, user_id, role, permissions)
    VALUES (?, ?, ?, ?, ?)
  `).run(generateUserId(), orgId, invitee.id, role, JSON.stringify(permissions));
  
  // Audit log
  db.prepare(`
    INSERT INTO audit_logs (id, organization_id, user_id, action, resource_type, resource_id, details)
    VALUES (?, ?, ?, 'invite_member', 'organization', ?, ?)
  `).run(generateUserId(), orgId, userId, orgId, JSON.stringify({ email, role }));
  
  return c.json({ success: true });
});

// ==================== AUDIT LOGS ====================

// Get audit logs for organization
enterprise.get('/api/enterprise/organizations/:orgId/audit-logs', async (c) => {
  const { orgId } = c.params;
  const userId = c.get('userId');
  const { limit = 50, offset = 0, action, resource_type } = c.req.query();
  
  // Check membership
  const member = db.prepare(`
    SELECT * FROM organization_members WHERE organization_id = ? AND user_id = ?
  `).get(orgId, userId);
  
  if (!member) {
    return c.json({ error: 'Not a member of this organization' }, 403);
  }
  
  let query = `SELECT al.*, u.email as user_email 
    FROM audit_logs al 
    LEFT JOIN users u ON al.user_id = u.id 
    WHERE al.organization_id = ?`;
  const params: any[] = [orgId];
  
  if (action) {
    query += ` AND al.action = ?`;
    params.push(action);
  }
  if (resource_type) {
    query += ` AND al.resource_type = ?`;
    params.push(resource_type);
  }
  
  query += ` ORDER BY al.created_at DESC LIMIT ? OFFSET ?`;
  params.push(parseInt(limit as string), parseInt(offset as string));
  
  const logs = db.prepare(query).all(...params);
  
  return c.json(logs);
});

// ==================== SCRIPT VERSION HISTORY ====================

// Save script version
enterprise.post('/api/enterprise/scripts/:scriptId/versions', async (c) => {
  const { scriptId } = c.params;
  const userId = c.get('userId');
  const { content, change_summary } = await c.req.json();
  
  // Get current version number
  const lastVersion = db.prepare(`
    SELECT MAX(version_number) as max_version FROM script_versions WHERE script_id = ?
  `).get(scriptId) as { max_version: number | null };
  
  const newVersion = (lastVersion?.max_version || 0) + 1;
  
  db.prepare(`
    INSERT INTO script_versions (id, script_id, version_number, content, changed_by, change_summary)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(generateUserId(), scriptId, newVersion, content, userId, change_summary || '');
  
  // Audit log
  db.prepare(`
    INSERT INTO audit_logs (id, user_id, action, resource_type, resource_id, details)
    VALUES (?, ?, 'create_version', 'script', ?, ?)
  `).run(generateUserId(), userId, scriptId, JSON.stringify({ version: newVersion }));
  
  return c.json({ id: generateUserId(), version_number: newVersion });
});

// Get script version history
enterprise.get('/api/enterprise/scripts/:scriptId/versions', async (c) => {
  const { scriptId } = c.params;
  const userId = c.get('userId');
  
  // Verify access
  const script = db.prepare(`SELECT user_id FROM scripts WHERE id = ?`).get(scriptId);
  if (!script) {
    return c.json({ error: 'Script not found' }, 404);
  }
  
  // Check if user has access
  const hasAccess = db.prepare(`
    SELECT 1 FROM scripts WHERE id = ? AND user_id = ?
    UNION
    SELECT 1 FROM script_collaborators WHERE script_id = ? AND user_id = ?
  `).get(scriptId, userId, scriptId, userId);
  
  if (!hasAccess) {
    return c.json({ error: 'Access denied' }, 403);
  }
  
  const versions = db.prepare(`
    SELECT sv.*, u.email as changed_by_email
    FROM script_versions sv
    LEFT JOIN users u ON sv.changed_by = u.id
    WHERE sv.script_id = ?
    ORDER BY sv.version_number DESC
  `).all(scriptId);
  
  return c.json(versions);
});

// Restore specific version
enterprise.post('/api/enterprise/scripts/:scriptId/versions/:versionNumber/restore', async (c) => {
  const { scriptId, versionNumber } = c.params;
  const userId = c.get('userId');
  
  // Get the version
  const version = db.prepare(`
    SELECT * FROM script_versions WHERE script_id = ? AND version_number = ?
  `).get(scriptId, parseInt(versionNumber));
  
  if (!version) {
    return c.json({ error: 'Version not found' }, 404);
  }
  
  // Update script with old content
  const v = version as any;
  db.prepare(`
    UPDATE scripts SET content = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
  `).run(v.content, scriptId);
  
  // Audit log
  db.prepare(`
    INSERT INTO audit_logs (id, user_id, action, resource_type, resource_id, details)
    VALUES (?, ?, 'restore_version', 'script', ?, ?)
  `).run(generateUserId(), userId, scriptId, JSON.stringify({ restored_version: versionNumber }));
  
  return c.json({ success: true });
});

// ==================== PERMISSIONS CHECK HELPER ====================

export function checkPermission(userId: string, orgId: string, permission: string): boolean {
  const member = db.prepare(`
    SELECT permissions FROM organization_members WHERE organization_id = ? AND user_id = ?
  `).get(orgId, userId) as { permissions: string } | undefined;
  
  if (!member) return false;
  
  const permissions = JSON.parse(member.permissions || '[]');
  return permissions.includes('all') || permissions.includes(permission);
}

export default enterprise;