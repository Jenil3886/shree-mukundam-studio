function fromDate(value: string) {
  return new Date(value + 'T00:00:00Z');
}

export const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const monthNames = Array.from({ length: 12 }, (_, index) =>
  new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' }).format(
    new Date(Date.UTC(2024, index, 1)),
  ),
);

export function dateText(value: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('en-GB', {
    ...options,
    timeZone: 'UTC',
  }).format(fromDate(value));
}

export function shiftDay(value: string, amount: number) {
  const day = fromDate(value);
  day.setUTCDate(day.getUTCDate() + amount);
  return day.toISOString().slice(0, 10);
}

export function shiftMonth(value: string, amount: number) {
  const month = fromDate(value + '-01');
  month.setUTCMonth(month.getUTCMonth() + amount);
  return month.toISOString().slice(0, 7);
}

export function monthDays(month: string) {
  const first = month + '-01';
  const offset = (fromDate(first).getUTCDay() + 6) % 7;
  const count = Number(shiftDay(shiftMonth(month, 1) + '-01', -1).slice(-2));
  return [
    ...Array<string | null>(offset).fill(null),
    ...Array.from({ length: count }, (_, index) => shiftDay(first, index)),
  ];
}

export function withinDates(value: string, min?: string, max?: string) {
  return (!min || value >= min) && (!max || value <= max);
}
