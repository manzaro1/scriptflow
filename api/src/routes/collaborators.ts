
const collaborators = new Hono();

// Invite collaborator
collaborators.post('/scripts/:id/collaborators', async (c) => {
  const user = c.get('user');
  const scriptId = c.req.param('id');
  const { email, role } = await c.req.json();
  if (!email) return c.json({ error: 'Email is required' }, 400);

  const script = db.query('SELECT user_id, title FROM scripts WHERE id = ?').get(scriptId) as any;
  if (!script || script.user_id !== user.userId) return c.json({ error: 'Permission denied' }, 403);
  if (String(email).toLowerCase() === user.email.toLowerCase()) return c.json({ error: 'Cannot invite yourself' }, 400);

  const existingUser = db.query('SELECT id FROM users WHERE email = ?').get(String(email).toLowerCase()) as any;
  try {
    db.query('INSERT INTO script_collaborators (script_id, user_id, email, role, status) VALUES (?, ?, ?, ?, ?)')
      .run(scriptId, existingUser?.id || null, String(email).toLowerCase(), role || 'viewer', existingUser ? 'active' : 'pending');
    return c.json({ success: true }, 201);
  } catch { return c.json({ error: 'Already a collaborator' }, 409); }
});

// List collaborators
collaborators.get('/scripts/:id/collaborators', (c) => {
  const user = c.get('user');
  const scriptId = c.req.param('id');
  const script = db.query('SELECT user_id FROM scripts WHERE id = ?').get(scriptId) as any;
  if (!script) return c.json({ error: 'Not found' }, 404);
  if (script.user_id !== user.userId) {
    const collab = db.query('SELECT id FROM script_collaborators WHERE script_id = ? AND user_id = ?').get(scriptId, user.userId);
    if (!collab) return c.json({ error: 'Not found' }, 404);
  }
  return c.json(db.query('SELECT id, email, role, status, created_at FROM script_collaborators WHERE script_id = ?').all(scriptId));
});

// Update collaborator role
collaborators.patch('/scripts/:id/collaborators/:collabId', async (c) => {
  const user = c.get('user');
  const scriptId = c.req.param('id');
  const collabId = c.req.param('collabId');
  const { role } = await c.req.json();
  const script = db.query('SELECT user_id FROM scripts WHERE id = ?').get(scriptId) as any;
  if (!script || script.user_id !== user.userId) return c.json({ error: 'Permission denied' }, 403);
  db.query('UPDATE script_collaborators SET role = ? WHERE id = ? AND script_id = ?').run(role, collabId, scriptId);
  return c.json({ success: true });
});

// Remove collaborator
collaborators.delete('/scripts/:id/collaborators/:collabId', (c) => {
  const user = c.get('user');
  const scriptId = c.req.param('id');
  const collabId = c.req.param('collabId');
  const script = db.query('SELECT user_id FROM scripts WHERE id = ?').get(scriptId) as any;
  if (!script || script.user_id !== user.userId) return c.json({ error: 'Permission denied' }, 403);
  db.query('DELETE FROM script_collaborators WHERE id = ? AND script_id = ?').run(collabId, scriptId);
  return c.json({ success: true });
});

// All collaborators across user's scripts
collaborators.get('/', (c) => {
  const user = c.get('user');
  return c.json(db.query(`SELECT sc.id, sc.script_id, sc.email, sc.role, sc.status, sc.created_at, s.title as script_title
    FROM script_collaborators sc JOIN scripts s ON sc.script_id = s.id
    WHERE s.user_id = ? ORDER BY sc.created_at DESC`).all(user.userId));
});

// Collaborator count
collaborators.get('/count', (c) => {
  const user = c.get('user');
  const result = db.query(`SELECT COUNT(DISTINCT email) as count FROM script_collaborators sc
    JOIN scripts s ON sc.script_id = s.id WHERE s.user_id = ?`).get(user.userId) as any;
  return c.json({ count: result?.count || 0 });
});

export default collaborators;
