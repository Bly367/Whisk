
import { addDays, parseDateOnly, toDateOnly } from '@/lib/dates';

export type WeekDay = {
  date: string;
  label: string;
  shortLabel: string;
  isToday: boolean;
};

const WEEKDAY_LONG = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const DAY_LABEL_FMT = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
});

const RANGE_LABEL_FMT = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
});

export function weekDays(weekStart: string, today: Date = new Date()): WeekDay[] {
  const todayIso = toDateOnly(today);
  return WEEKDAY_LONG.map((shortLabel, index) => {
    const date = addDays(weekStart, index);
    return {
      date,
      label: DAY_LABEL_FMT.format(parseDateOnly(date)),
      shortLabel,
      isToday: date === todayIso,
    };
  });
}

export function formatWeekRange(weekStart: string): string {
  const end = addDays(weekStart, 6);
  return `${RANGE_LABEL_FMT.format(parseDateOnly(weekStart))} – ${RANGE_LABEL_FMT.format(parseDateOnly(end))}`;
}
