import type { ReactNode } from 'react';
import { SQLiteProvider } from 'expo-sqlite';

import { migrateDbIfNeeded } from '@/data/database';
import { DATABASE_NAME } from '@/data/schema';

type Props = {
  children: ReactNode;
};

export function DatabaseProvider({ children }: Props) {
  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={migrateDbIfNeeded}>
      {children}
    </SQLiteProvider>
  );
}
