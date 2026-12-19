import type { LeftoversLink, MealPlanEntry, MealSlot, Repositories } from '@/data';

export type ScheduleLeftoversInput = {
  sourceMealPlanEntryId: string;
  targetPlanDate: string;
  targetSlot: MealSlot;
  targetMealPlanId?: string;
  label?: string | null;
  servingsRemaining?: number | null;
  note?: string | null;
};

export type ScheduleLeftoversResult = {
  link: LeftoversLink;
  targetEntry: MealPlanEntry;
  sourceEntry: MealPlanEntry;
  sourceRecipeId: string | null;
};

export type WeekDateOption = {
  date: string;
  shortLabel: string;
};

export function isLaterPlanDate(sourcePlanDate: string, targetPlanDate: string): boolean {
  return targetPlanDate > sourcePlanDate;
}

export function filterLaterWeekDates<T extends WeekDateOption>(
  sourcePlanDate: string,
  weekDates: T[],
): T[] {
  return weekDates.filter((day) => isLaterPlanDate(sourcePlanDate, day.date));
}

export function defaultLaterTargetDate(
  sourcePlanDate: string,
  weekDates: WeekDateOption[],
): string | null {
  const later = filterLaterWeekDates(sourcePlanDate, weekDates);
  if (later.length === 0) {
    return null;
  }
  return later[0]?.date ?? null;
}

function findEntryAcrossPlans(
  repos: Pick<Repositories, 'mealPlans'>,
  entryId: string,
): { planId: string; entry: MealPlanEntry } | null {
  for (const planMeta of repos.mealPlans.list()) {
    const plan = repos.mealPlans.getById(planMeta.id);
    if (!plan) continue;
    const entry = plan.entries.find((e) => e.id === entryId);
    if (entry) {
      return { planId: plan.id, entry };
    }
  }
  return null;
}

export function scheduleLeftovers(
  repos: Pick<Repositories, 'mealPlans' | 'leftovers' | 'recipes'>,
  input: ScheduleLeftoversInput,
): ScheduleLeftoversResult {
  const found = findEntryAcrossPlans(repos, input.sourceMealPlanEntryId);
  if (!found) {
    throw new Error(`Meal plan entry not found: ${input.sourceMealPlanEntryId}`);
  }

  const { entry: sourceEntry, planId: sourcePlanId } = found;
  const sourceRecipeId = sourceEntry.recipeId;

  if (!isLaterPlanDate(sourceEntry.planDate, input.targetPlanDate)) {
    throw new Error(
      `Leftovers must target a later plan date than ${sourceEntry.planDate} (got ${input.targetPlanDate})`,
    );
  }

  if (sourceRecipeId) {
    const recipe = repos.recipes.getById(sourceRecipeId);
    if (!recipe || recipe.deletedAt) {
      throw new Error(`Source recipe not found: ${sourceRecipeId}`);
    }
  }

  const targetMealPlanId = input.targetMealPlanId ?? sourcePlanId;
  const targetPlan = repos.mealPlans.getById(targetMealPlanId);
  if (!targetPlan) {
    throw new Error(`Meal plan not found: ${targetMealPlanId}`);
  }

  const siblings = targetPlan.entries.filter(
    (e) => e.planDate === input.targetPlanDate && e.slot === input.targetSlot,
  );

  const defaultNote = input.label?.trim() || 'Leftovers';
  const note = input.note?.trim() || defaultNote;

  const targetEntry = repos.mealPlans.addEntry({
    mealPlanId: targetMealPlanId,
    recipeId: sourceRecipeId,
    planDate: input.targetPlanDate,
    slot: input.targetSlot,
    note,
    position: siblings.length,
  });

  const link = repos.leftovers.create({
    sourceRecipeId,
    sourceMealPlanEntryId: sourceEntry.id,
    leftoverRecipeId: sourceRecipeId,
    targetMealPlanEntryId: targetEntry.id,
    householdId: targetPlan.householdId,
    label: input.label ?? null,
    servingsRemaining: input.servingsRemaining ?? null,
  });

  return {
    link,
    targetEntry,
    sourceEntry,
    sourceRecipeId,
  };
}

export function undoScheduleLeftovers(
  repos: Pick<Repositories, 'mealPlans' | 'leftovers'>,
  result: Pick<ScheduleLeftoversResult, 'link' | 'targetEntry'>,
): void {
  repos.mealPlans.removeEntry(result.targetEntry.id);
  repos.leftovers.softDelete(result.link.id);
}
