import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import dotenv from 'dotenv';
import { getPoolConfig } from '../src/db.js';

dotenv.config();

const { Client } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseTargetDatabase(config) {
  if (config.connectionString) {
    const url = new URL(config.connectionString);
    const dbName = url.pathname.replace(/^\//, '') || 'coffee_order_db';
    const adminUrl = new URL(config.connectionString);
    adminUrl.pathname = '/postgres';
    return {
      dbName,
      adminConfig: { connectionString: adminUrl.toString() },
      targetConfig: config,
    };
  }

  return {
    dbName: config.database,
    adminConfig: { ...config, database: 'postgres' },
    targetConfig: config,
  };
}

async function ensureDatabaseExists(dbName, adminConfig) {
  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
    throw new Error(`Invalid database name: ${dbName}`);
  }

  const adminClient = new Client(adminConfig);
  await adminClient.connect();
  try {
    const { rows } = await adminClient.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [dbName],
    );
    if (rows.length === 0) {
      await adminClient.query(`CREATE DATABASE "${dbName}"`);
      console.log(`Created database "${dbName}".`);
    } else {
      console.log(`Database "${dbName}" already exists.`);
    }
  } finally {
    await adminClient.end();
  }
}

async function init() {
  const { dbName, adminConfig, targetConfig } = parseTargetDatabase(getPoolConfig());
  await ensureDatabaseExists(dbName, adminConfig);

  const schemaSql = await fs.readFile(path.join(__dirname, 'schema.sql'), 'utf8');
  const seedSql = await fs.readFile(path.join(__dirname, 'seed.sql'), 'utf8');

  const targetClient = new Client(targetConfig);
  await targetClient.connect();
  try {
    await targetClient.query(schemaSql);
    await targetClient.query(seedSql);
    console.log('Schema applied and seed data inserted.');
  } finally {
    await targetClient.end();
  }
}

init().catch((err) => {
  console.error('Database initialization failed:', err.message);
  process.exit(1);
});
