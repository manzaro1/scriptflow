import { db } from './src/db'; db.run('DELETE FROM subscription_plans'); console.log('Cleared');
