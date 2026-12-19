import type { SQLiteDatabase } from 'expo-sqlite';

import { createExpoDbClient, type DbClient } from '@/data/client';
import {
  DATABASE_NAME,
  MIGRATION_V1,
  MIGRATION_V2,
  MIGRATION_V2_TENANT_COLUMNS,
  SCHEMA_VERSION,
} from '@/data/schema';

let cachedClient: DbClient | null = null;

function ensureTenantColumns(db: DbClient): void {
  for (const { table, column, definition } of MIGRATION_V2_TENANT_COLUMNS) {
    const cols = db.all<{ name: string }>(`PRAGMA table_info(${table})`);
    if (!cols.some((c) => c.name === column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  }
}

async function ensureTenantColumnsAsync(db: SQLiteDatabase): Promise<void> {
  for (const { table, column, definition } of MIGRATION_V2_TENANT_COLUMNS) {
    const cols = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
    if (!cols.some((c) => c.name === column)) {
      await db.execAsync(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  }
}

function applyMigrationSql(db: DbClient, sql: string): void {
  db.exec(sql);
}

export function applySchemaV2Extensions(db: DbClient): void {
  applyMigrationSql(db, MIGRATION_V2);
  ensureTenantColumns(db);
}

async function applyMigrationSqlAsync(db: SQLiteDatabase, sql: string): Promise<void> {
  const statements = sql
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .filter((s) => !/journal_mode\s*=\s*WAL/i.test(s));
  for (const statement of statements) {
    await db.execAsync(statement);
  }
}

export function migrate(db: DbClient): void {
  db.exec('PRAGMA foreign_keys = ON');
  const row = db.get<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;

  if (version >= SCHEMA_VERSION) {
    return;
  }

  db.withTransaction(() => {
    if (version === 0) {
      applyMigrationSql(db, MIGRATION_V1);
      version = 1;
    }
    if (version === 1) {
      applySchemaV2Extensions(db);
      version = 2;
    }
    db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  });
}

export async function migrateAsync(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  if (version >= SCHEMA_VERSION) {
    return;
  }

  await db.withTransactionAsync(async () => {
    if (version === 0) {
      await applyMigrationSqlAsync(db, MIGRATION_V1);
      version = 1;
    }
    if (version === 1) {
      await applyMigrationSqlAsync(db, MIGRATION_V2);
      await ensureTenantColumnsAsync(db);
      version = 2;
    }
    await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  });
}

export function getDatabase(): DbClient {
  if (cachedClient) {
    return cachedClient;
  }

  const SQLite = require('expo-sqlite') as typeof import('expo-sqlite');
  const native = SQLite.openDatabaseSync(DATABASE_NAME);
  const client = createExpoDbClient(native);
  migrate(client);
  cachedClient = client;
  return client;
}

export function setDatabaseForTests(client: DbClient | null): void {
  cachedClient = client;
}

export async function migrateDbIfNeeded(db: SQLiteDatabase): Promise<void> {
  await migrateAsync(db);
  cachedClient = createExpoDbClient(db);
}
