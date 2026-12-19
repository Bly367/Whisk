import BetterSqlite3 from 'better-sqlite3';

import type { DbClient, SqlValue } from '@/data/client';
import { migrate } from '@/data/database';

export function createTestDbClient(): DbClient {
  const sqlite = new BetterSqlite3(':memory:');
  sqlite.pragma('foreign_keys = ON');

  const statementCache = new Map<string, BetterSqlite3.Statement>();
  const prepare = (sql: string) => {
    let stmt = statementCache.get(sql);
    if (!stmt) {
      stmt = sqlite.prepare(sql);
      statementCache.set(sql, stmt);
    }
    return stmt;
  };

  const client: DbClient = {
    exec(sql: string) {
      sqlite.exec(sql);
    },
    run(sql: string, params: SqlValue[] = []) {
      const info = prepare(sql).run(...(params as SqlValue[]));
      return {
        changes: info.changes,
        lastInsertRowId: Number(info.lastInsertRowid),
      };
    },
    get<T>(sql: string, params: SqlValue[] = []) {
      return (prepare(sql).get(...(params as SqlValue[])) as T | undefined) ?? null;
    },
    all<T>(sql: string, params: SqlValue[] = []) {
      return prepare(sql).all(...(params as SqlValue[])) as T[];
    },
    withTransaction<T>(fn: () => T) {
      const trx = sqlite.transaction(fn);
      return trx();
    },
  };

  migrate(client);
  return client;
}
