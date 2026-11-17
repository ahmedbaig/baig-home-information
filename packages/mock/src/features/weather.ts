import { HOME_TIMEZONE, MOCK_CODES, PATH_FORECAST } from './constants.ts';
import { errors, sendJson } from '../http.ts';
import type { MockFeature } from '../types.ts';
import type { Forecast } from './types.ts';

function wave(seed: number, spread: number): number {
  return Math.round(Math.sin(seed * 12.9898) * spread * 10) / 10;
}

function localParts(date: Date, timezone: string): { day: string; time: string; hour: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value])
  );
  const day = `${parts.year}-${parts.month}-${parts.day}`;
  return { day, time: `${day}T${parts.hour}:00`, hour: Number(parts.hour) };
}

export function mockForecast(
  latitude: number,
  longitude: number,
  timezone = HOME_TIMEZONE,
  now = new Date()
): Forecast {
  const { day: today, time, hour } = localParts(now, timezone);
  const start = Date.parse(`${today}T12:00:00Z`);
  const days = Array.from({ length: 7 }, (_, i) => new Date(start + i * 86_400_000));
  const daySeed = (i: number) => Math.floor(start / 86_400_000) + i;
  const weather = days.map((_, i) => MOCK_CODES[Math.abs(daySeed(i)) % MOCK_CODES.length] ?? 0);
  const max = days.map((_, i) => Math.round((25 + wave(daySeed(i), 4)) * 10) / 10);
  const min = days.map((_, i) => Math.round((17 + wave(daySeed(i) + 7, 2.5)) * 10) / 10);
  const rainChance = weather.map((code) => (code >= 61 ? 60 + (code % 30) : code === 3 ? 25 : 5));
  const dayMax = max[0] ?? 25;
  const dayMin = min[0] ?? 17;
  const curve = Math.max(0, Math.sin(((hour - 6) / 24) * 2 * Math.PI));
  const temperature = Math.round((dayMin + (dayMax - dayMin) * curve) * 10) / 10;

  return {
    latitude,
    longitude,
    timezone,
    fetchedAt: now.toISOString(),
    current: {
      time,
      temperature_2m: temperature,
      apparent_temperature: Math.round((temperature + 1.2) * 10) / 10,
      relative_humidity_2m: 55 + Math.round(wave(daySeed(0) + 3, 15)),
      weather_code: weather[0] ?? 0,
      wind_speed_10m: Math.round((14 + wave(daySeed(0) + 5, 8)) * 10) / 10,
      wind_direction_10m: (Math.abs(daySeed(0)) * 47) % 360,
      precipitation: (weather[0] ?? 0) >= 61 ? 1.4 : 0,
      uv_index: hour >= 7 && hour <= 18 ? Math.round(10 * curve * 10) / 10 : 0,
      is_day: hour >= 6 && hour < 20 ? 1 : 0
    },
    daily: {
      time: days.map((date) => date.toISOString().slice(0, 10)),
      weather_code: weather,
      temperature_2m_max: max,
      temperature_2m_min: min,
      precipitation_probability_max: rainChance,
      precipitation_sum: rainChance.map((chance) => (chance >= 60 ? Math.round(chance / 8) : 0)),
      uv_index_max: weather.map((code) => (code >= 61 ? 5 : 10)),
      sunrise: days.map((date) => `${date.toISOString().slice(0, 10)}T05:41`),
      sunset: days.map((date) => `${date.toISOString().slice(0, 10)}T19:43`)
    }
  };
}

export function weatherFeature(): MockFeature {
  return ({ path, method, url, res, caller }) => {
    if (path !== PATH_FORECAST) return false;
    if (method !== 'GET') throw errors.method();
    caller();
    const lat = url.searchParams.get('lat');
    const lon = url.searchParams.get('lon');
    const missing = [
      ...(lat ? [] : [{ field: 'lat', rule: 'required', message: 'lat is required' }]),
      ...(lon ? [] : [{ field: 'lon', rule: 'required', message: 'lon is required' }])
    ];
    if (missing.length > 0) throw errors.badRequest(missing);
    const latitude = Number(lat);
    const longitude = Number(lon);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      throw errors.badRequest([
        { field: 'lat', rule: 'number', message: 'lat and lon must be numbers' }
      ]);
    }
    sendJson(res, 200, mockForecast(latitude, longitude));
    return true;
  };
}
