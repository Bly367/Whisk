import type { RecipeListItem, RecipeSort } from '@/data/contracts';
import type { PantrySearchMode } from '@/features/pantry';

export type CookTimeFilter = 'any' | 'le15' | 'le30' | 'le60';
export type DateAddedFilter = 'any' | 'week' | 'month';

export type LibraryFilterState = {
  search: string;
  tagIds: string[];
  collectionId: string | null;
  cookTime: CookTimeFilter;
  dateAdded: DateAddedFilter;
  sort: RecipeSort;
  pantryMode: PantrySearchMode;
};

export const DEFAULT_LIBRARY_FILTERS: LibraryFilterState = {
  search: '',
  tagIds: [],
  collectionId: null,
  cookTime: 'any',
  dateAdded: 'any',
  sort: 'newest',
  pantryMode: 'off',
};

export const PANTRY_MODE_OPTIONS: { value: PantrySearchMode; label: string }[] = [
  { value: 'off', label: 'Pantry off' },
  { value: 'boost', label: 'Boost by pantry' },
  { value: 'filter', label: 'Only pantry matches' },
];

export const SORT_OPTIONS: { value: RecipeSort; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'title_asc', label: 'A–Z' },
  { value: 'recently_cooked', label: 'Recently cooked' },
  { value: 'rating', label: 'Rating' },
];

export const COOK_TIME_OPTIONS: { value: CookTimeFilter; label: string }[] = [
  { value: 'any', label: 'Any time' },
  { value: 'le15', label: '≤ 15 min' },
  { value: 'le30', label: '≤ 30 min' },
  { value: 'le60', label: '≤ 60 min' },
];

export const DATE_ADDED_OPTIONS: { value: DateAddedFilter; label: string }[] = [
  { value: 'any', label: 'Any date' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
];

function totalMinutes(item: RecipeListItem): number | null {
  if (item.prepMinutes == null && item.cookMinutes == null) return null;
  return (item.prepMinutes ?? 0) + (item.cookMinutes ?? 0);
}

function withinDateWindow(iso: string, filter: DateAddedFilter, nowMs: number): boolean {
  if (filter === 'any') return true;
  const createdMs = Date.parse(iso);
  if (Number.isNaN(createdMs)) return true;
  const ms = filter === 'week' ? 7 * 24 * 60 * 60 * 1000 : 30 * 24 * 60 * 60 * 1000;
  return nowMs - createdMs <= ms;
}

export function applyLibraryFilters(
  items: RecipeListItem[],
  filters: LibraryFilterState,
  collectionRecipeIds: Set<string> | null,
  now = new Date(),
): RecipeListItem[] {
  const nowMs = now.getTime();
  const maxCook =
    filters.cookTime === 'le15' ? 15 : filters.cookTime === 'le30' ? 30 : filters.cookTime === 'le60' ? 60 : null;

  return items.filter((item) => {
    if (collectionRecipeIds && !collectionRecipeIds.has(item.id)) {
      return false;
    }

    if (maxCook != null) {
      const minutes = totalMinutes(item);
      if (minutes == null || minutes > maxCook) return false;
    }

    if (!withinDateWindow(item.createdAt, filters.dateAdded, nowMs)) {
      return false;
    }

    return true;
  });
}

export function activeFilterCount(filters: LibraryFilterState): number {
  let count = 0;
  if (filters.tagIds.length) count += 1;
  if (filters.collectionId) count += 1;
  if (filters.cookTime !== 'any') count += 1;
  if (filters.dateAdded !== 'any') count += 1;
  if (filters.pantryMode !== 'off') count += 1;
  return count;
}
