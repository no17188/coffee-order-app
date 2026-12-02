import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db } from '../src/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function ensureSchemaAndSeed() {
  const schemaSql = await fs.readFile(path.join(__dirname, 'schema.sql'), 'utf8');
  await db.query(schemaSql);

  if (process.env.AUTO_SEED === 'false') {
    return;
  }

  const { rows: menuCountRows } = await db.query('SELECT COUNT(*)::int AS count FROM menus');
  const { rows: orderCountRows } = await db.query('SELECT COUNT(*)::int AS count FROM orders');

  if (menuCountRows[0].count === 0 && orderCountRows[0].count === 0) {
    const seedSql = await fs.readFile(path.join(__dirname, 'seed.sql'), 'utf8');
    await db.query(seedSql);
    console.log('Seeded initial coffee menus.');
  }
}
