import dotenv from 'dotenv';
import { createApp } from './app.js';
import { db } from './db.js';
import { ensureSchemaAndSeed } from '../db/migrate.js';

dotenv.config();

const PORT = Number(process.env.PORT || 4000);
const app = createApp(db);

async function start() {
  if (process.env.AUTO_INIT_DB !== 'false') {
    await ensureSchemaAndSeed();
  }

  app.listen(PORT, () => {
    console.log(`Coffee Order API server listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
