import { HOME_TIMEZONE, LOCALE } from '../constants';

const dateTime = new Intl.DateTimeFormat(LOCALE, {
  timeZone: HOME_TIMEZONE,
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit'
});
const dateOnly = new Intl.DateTimeFormat(LOCALE, {
  timeZone: HOME_TIMEZONE,
  weekday: 'short',
  day: 'numeric',
  month: 'short'
});
const timeOnly = new Intl.DateTimeFormat(LOCALE, {
  timeZone: HOME_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit'
});
const relative = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' });

function parse(value: string | undefined | null): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDateTime(value: string | undefined | null): string {
  const date = parse(value);
  return date ? dateTime.format(date) : '—';
}

export function formatDate(value: string | undefined | null): string {
  const date = parse(value);
  return date ? dateOnly.format(date) : '—';
}

export function formatTime(value: string | undefined | null): string {
  const date = parse(value);
  return date ? timeOnly.format(date) : '—';
}

export function formatAgo(value: string | undefined | null, now = Date.now()): string {
  const date = parse(value);
  if (!date) return '—';
  const seconds = Math.round((date.getTime() - now) / 1000);
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ['day', 86_400],
    ['hour', 3_600],
    ['minute', 60]
  ];
  for (const [unit, size] of steps) {
    if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
  }
  return relative.format(seconds, 'second');
}

export function formatDuration(totalSeconds: number | undefined | null): string {
  if (totalSeconds === undefined || totalSeconds === null || !Number.isFinite(totalSeconds)) {
    return '—';
  }
  const minutes = Math.round(totalSeconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export function formatNumber(value: number | undefined | null, digits = 0): string {
  if (value === undefined || value === null || !Number.isFinite(value)) return '—';
  return value.toLocaleString(LOCALE, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  });
}

export function toInt(value: string | number | undefined | null): number {
  if (value === undefined || value === null || value === '') return 0;
  const parsed = typeof value === 'number' ? value : Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}
