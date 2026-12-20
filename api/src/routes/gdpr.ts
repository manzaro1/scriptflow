import { Hono } from 'hono';
import { db } from '../db';
import { verifyToken } from '../auth';

const app = new Hono();

function getUser(c: any) {
  const auth = c.req.header('authorization');
  if (!auth?.startsWith('Bearer ')) return null;
  const token = auth.slice(7);
  const payload = verifyToken(token);
  if (!payload) return null;
  return db.query('SELECT * FROM users WHERE id = ?').get(payload.userId) as any;
}

// GET /api/gdpr/export - Export all user data
app.get('/', (c) => {
  const user = getUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);

  try {
    const scripts = db.query('SELECT * FROM scripts WHERE user_id = ?').all(user.id);
    const characters = db.query('SELECT * FROM characters WHERE user_id = ?').all(user.id);
    const storyboards = db.query('SELECT * FROM storyboards WHERE user_id = ?').all(user.id);
    const collaborators = db.query(
      'SELECT sc.*, s.title FROM script_collaborators sc JOIN scripts s ON sc.script_id = s.id WHERE sc.email = ?',
      user.email
    );

    const exportData = {
      account: {
        id: user.id,
        email: user.email,
        created_at: user.first_touch_at || user.created_at,
        updated_at: user.updated_at,
      },
      scripts,
      characters,
      storyboards,
      collaborations: collaborators,
      exported_at: new Date().toISOString(),
    };

    return c.json(exportData);
  } catch (error) {
    console.error('GDPR export error:', error);
    return c.json({ error: 'Failed to export data' }, 500);
  }
});

// DELETE /api/gdpr/delete - Delete all user data
app.delete('/', async (c) => {
  const user = getUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);

  try {
    // Delete related data first (foreign keys)
    db.query('DELETE FROM script_collaborators WHERE email = ?').run(user.email);
    db.query('DELETE FROM storyboards WHERE user_id = ?').run(user.id);
    db.query('DELETE FROM characters WHERE user_id = ?').run(user.id);
    db.query('DELETE FROM scripts WHERE user_id = ?').run(user.id);
    
    // Delete account
    db.query('DELETE FROM users WHERE id = ?').run(user.id);

    return c.json({ success: true, message: 'All data deleted successfully' });
  } catch (error) {
    console.error('GDPR delete error:', error);
    return c.json({ error: 'Failed to delete data' }, 500);
  }
});

export default app;
