import type { AuthMode } from '@dashboard/sdk';
import type { Place, Zone } from './weather/types';

export const moduleInfo = {
  id: 'weather',
  title: 'Weather',
  index: 2,
  readScope: 'weather:read',
  topics: ['weather']
} as const;

export const home: Place = { name: 'Sydney', latitude: -33.87, longitude: 151.21 };
export const HOME_TIMEZONE = 'Australia/Sydney';

export const devScopes = [moduleInfo.readScope];
export const DEFAULT_AUTH_MODE: AuthMode = 'dev';

export const FORECAST_PATH = '/api/v1/weather/forecast';
export const FORECAST_REFRESH_MS = 15 * 60_000;
export const CLOCK_TICK_MS = 1000;
export const COMPASS_POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export const ZONES_STORAGE_KEY = 'weather.zones';
export const DEFAULT_ZONES = ['Australia/Sydney', 'Pacific/Auckland', 'Europe/London', 'UTC'];
export const ZONE_CHOICES: Zone[] = [
  { id: 'Australia/Sydney', label: 'Sydney' },
  { id: 'Australia/Perth', label: 'Perth' },
  { id: 'Pacific/Auckland', label: 'Auckland' },
  { id: 'Asia/Tokyo', label: 'Tokyo' },
  { id: 'Asia/Singapore', label: 'Singapore' },
  { id: 'Asia/Kolkata', label: 'Mumbai' },
  { id: 'Asia/Karachi', label: 'Karachi' },
  { id: 'Asia/Dubai', label: 'Dubai' },
  { id: 'Europe/London', label: 'London' },
  { id: 'Europe/Berlin', label: 'Berlin' },
  { id: 'America/New_York', label: 'New York' },
  { id: 'America/Los_Angeles', label: 'Los Angeles' },
  { id: 'UTC', label: 'UTC' }
];
