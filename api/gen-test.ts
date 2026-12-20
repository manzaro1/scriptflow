import { generateToken } from './src/auth';
import { db } from './src/db';

const token = generateToken('user_d7hrltezl', 'charleslevison@gmail.com');
console.log('Generated token:', token);

const scriptId = '83652c0c-7334-449b-bf7c-fbb56e12c2eb';

// Verify script exists
const script = db.query('SELECT id, title, user_id FROM scripts WHERE id = ?').get(scriptId) as any;
console.log('Script:', script ? `${script.title} (${script.user_id})` : 'NOT FOUND');

const res = await fetch('http://localhost:3001/api/storyboard/generate', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  },
  body: JSON.stringify({
    scriptId,
    config: {
      aspectRatio: '2.39:1',
      style: 'cinematic',
      detailLevel: 'comprehensive'
    }
  }),
});

console.log('Status:', res.status);
const data = await res.json();
console.log('Response:', JSON.stringify(data, null, 2).slice(0, 3000));
