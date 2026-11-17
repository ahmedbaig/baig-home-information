import { COMPASS_POINTS } from '../constants';
import type { DaySummary, Forecast } from './types';

export function direction(degrees: number): string {
  return COMPASS_POINTS[Math.round((((degrees % 360) + 360) % 360) / 45) % 8] ?? 'N';
}

export function round(value: number): string {
  return String(Math.round(value));
}

export function clock(localIso: string): string {
  return localIso.slice(11, 16);
}

export function dayLabel(date: string): { weekday: string; day: string } {
  const parsed = new Date(`${date}T12:00:00Z`);
  return {
    weekday: parsed.toLocaleDateString('en-AU', { weekday: 'short', timeZone: 'UTC' }),
    day: String(parsed.getUTCDate())
  };
}

export function timeIn(iso: string, timezone: string): string {
  return new Date(iso).toLocaleTimeString('en-AU', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  });
}

export function days(forecast: Forecast): DaySummary[] {
  const d = forecast.daily;
  return d.time.map((date, i) => ({
    date,
    code: d.weather_code[i] ?? 0,
    max: d.temperature_2m_max[i] ?? 0,
    min: d.temperature_2m_min[i] ?? 0,
    rainChance: d.precipitation_probability_max[i] ?? 0
  }));
}
