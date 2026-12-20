
const scripts = new Hono();

const mapUserRow = (user: any) => ({
  id: user.id,
  email: user.email,
  full_name: user.full_name || '',
  country: user.country || '',
  profession: user.profession || '',
  profile_complete: user.profile_complete || 0,
});

// List user's scripts
scripts.get('/', (c) => {
  const user = c.get('user');
  const owned = db.query('SELECT * FROM scripts WHERE user_id = ? ORDER BY updated_at DESC').all(user.userId);
  const collab = db.query('SELECT s.* FROM scripts s JOIN script_collaborators sc ON s.id = sc.script_id WHERE sc.user_id = ? ORDER BY s.updated_at DESC').all(user.userId);
  const uniqueScripts = Array.from(new Map([...owned, ...collab].map((s: any) => [s.id, s])).values());
  return c.json(uniqueScripts);
});

// Get single script
scripts.get('/:id', (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const script = db.query('SELECT * FROM scripts WHERE id = ?').get(id) as any;
  if (!script) return c.json({ error: 'Not found' }, 404);

  if (script.user_id !== user.userId) {
    const collab = db.query('SELECT role FROM script_collaborators WHERE script_id = ? AND user_id = ?').get(id, user.userId) as any;
    if (!collab) return c.json({ error: 'Not found' }, 404);
  }
  return c.json(script);
});

// Create script
scripts.post('/', async (c) => {
  const user = c.get('user');
  const { title, author, content, genre, template_id } = await c.req.json();
  const id = generateScriptId();
  const now = new Date().toISOString();
  db.query('INSERT INTO scripts (id, user_id, title, author, content, created_at, updated_at, genre, template_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, user.userId, title || 'Untitled', author || '', JSON.stringify(content || []), now, now, genre || null, template_id || null);
  return c.json(db.query('SELECT * FROM scripts WHERE id = ?').get(id), 201);
});

// Apply template to existing script
scripts.post('/:id/apply-template', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const { template_id } = await c.req.json();
  const script = db.query('SELECT user_id FROM scripts WHERE id = ?').get(id) as any;
  if (!script) return c.json({ error: 'Not found' }, 404);

  if (script.user_id !== user.userId) {
    const collab = db.query("SELECT role FROM script_collaborators WHERE script_id = ? AND user_id = ? AND role = 'editor'").get(id, user.userId) as any;
    if (!collab) return c.json({ error: 'Permission denied' }, 403);
  }

  db.query('UPDATE scripts SET template_id = ?, updated_at = ? WHERE id = ?').run(template_id || null, new Date().toISOString(), id);
  return c.json({ success: true });
});

// Update script
scripts.patch('/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const body = await c.req.json();
  const script = db.query('SELECT user_id FROM scripts WHERE id = ?').get(id) as any;
  if (!script) return c.json({ error: 'Not found' }, 404);

  if (script.user_id !== user.userId) {
    const collab = db.query("SELECT role FROM script_collaborators WHERE script_id = ? AND user_id = ? AND role = 'editor'").get(id, user.userId) as any;
    if (!collab) return c.json({ error: 'Permission denied' }, 403);
  }

  const updates: string[] = [];
  const values: any[] = [];
  if (body.title !== undefined) { updates.push('title = ?'); values.push(body.title); }
  if (body.author !== undefined) { updates.push('author = ?'); values.push(body.author); }
  if (body.content !== undefined) { updates.push('content = ?'); values.push(JSON.stringify(body.content)); }
  if (body.genre !== undefined) { updates.push('genre = ?'); values.push(body.genre); }
  if (body.template_id !== undefined) { updates.push('template_id = ?'); values.push(body.template_id); }
  if (updates.length === 0) return c.json({ error: 'No fields to update' }, 400);

  updates.push('updated_at = ?');
  values.push(new Date().toISOString());
  values.push(id);
  db.query(`UPDATE scripts SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  return c.json({ success: true });
});

// Delete script
scripts.delete('/:id', (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const script = db.query('SELECT user_id FROM scripts WHERE id = ?').get(id) as any;
  if (!script || script.user_id !== user.userId) return c.json({ error: 'Not found' }, 404);
  db.query('DELETE FROM scripts WHERE id = ?').run(id);
  return c.json({ success: true });
});

export default scripts;
