import AsyncStorage from '@react-native-async-storage/async-storage';

import type { DbClient } from '@/data/client';
import { defaultUnlockPricing } from '@/features/trust/freeTier';
import { useSessionStore } from '@/features/trust/sessionStore';

export async function deleteAllLocalData(db: DbClient): Promise<void> {
  db.withTransaction(() => {
    db.exec('DELETE FROM recipe_tags');
    db.exec('DELETE FROM ingredients');
    db.exec('DELETE FROM collection_recipes');
    db.exec('DELETE FROM meal_plan_entries');
    db.exec('DELETE FROM meal_plan_template_entries');
    db.exec('DELETE FROM grocery_items');
    db.exec('DELETE FROM household_members');
    db.exec('DELETE FROM leftovers_links');
    db.exec('DELETE FROM compat_import_jobs');
    db.exec('DELETE FROM compat_export_packs');

    db.exec('DELETE FROM recipes');
    db.exec('DELETE FROM tags');
    db.exec('DELETE FROM collections');
    db.exec('DELETE FROM meal_plans');
    db.exec('DELETE FROM meal_plan_templates');
    db.exec('DELETE FROM grocery_lists');
    db.exec('DELETE FROM pantry_items');
    db.exec('DELETE FROM households');
  });

  await AsyncStorage.clear();

  useSessionStore.setState({
    mode: 'guest',
    hydrated: true,
    usage: {
      importsUsedThisWeek: 0,
      weekStartIso: new Date().toISOString().split('T')[0],
      isDowngraded: false,
    },
    entitlement: 'free',
    unlockPricing: defaultUnlockPricing(),
  });
}
