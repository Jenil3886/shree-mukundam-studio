export const hours = Array.from({ length: 12 }, (_, index) => index + 1);
export const minutes = Array.from({ length: 60 }, (_, index) => index);
export type Meridiem = 'AM' | 'PM';

export function parseClockTime(value: string) {
  if (!/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(value)) return;
  const [hour, minute] = value.split(':').map(Number);
  return {
    hour: hour % 12 || 12,
    minute,
    period: hour < 12 ? ('AM' as const) : ('PM' as const),
  };
}

export const twoDigits = (value: number) => String(value).padStart(2, '0');

export function toApiTime(hour: number, minute: number, period: Meridiem) {
  if (
    !hours.includes(hour) ||
    !minutes.includes(minute) ||
    (period !== 'AM' && period !== 'PM')
  )
    return '';
  return `${twoDigits((hour % 12) + (period === 'PM' ? 12 : 0))}:${twoDigits(minute)}`;
}

export function formatClockTime(value: string) {
  const time = parseClockTime(value);
  return time
    ? `${twoDigits(time.hour)}:${twoDigits(time.minute)} ${time.period}`
    : '';
}

export function eventTimingError(item: {
  date: string;
  endDate?: string;
  start: string;
  end: string;
}) {
  if (item.endDate && (!item.date || item.endDate < item.date))
    return 'end-date';
  if (
    item.start &&
    item.end &&
    (item.endDate || item.date) + item.end <= item.date + item.start
  )
    return 'end';
}
