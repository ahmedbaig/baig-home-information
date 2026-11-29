import type { AuthMode } from '@dashboard/sdk';
import type { PageDef } from './shared/types';
import type { Place, Zone } from './weather/types';

export const moduleInfo = {
  id: 'information',
  title: 'Information',
  topics: ['information']
} as const;

export const PAGES: PageDef[] = [
  { id: 'weather', title: 'Weather', index: 2, icon: 'cloud' },
  { id: 'car', title: 'Car', index: 6, icon: 'car' },
  { id: 'routes', title: 'Routes', index: 7, icon: 'route' },
  { id: 'bulletin', title: 'Bulletin', index: 11, icon: 'news' }
];

export const LOCALE = 'en-AU';
export const HOME_TIMEZONE = 'Australia/Sydney';
export const home: Place = { name: 'Sydney', latitude: -33.87, longitude: 151.21 };

export const devScopes: string[] = [];
export const DEFAULT_AUTH_MODE: AuthMode = 'dev';
export const ROLE_ADMIN = 'admin';

const API = '/api/v1/information';
export const FORECAST_PATH = `${API}/weather/forecast`;
export const VEHICLES_PATH = `${API}/car/vehicles`;
export const ROUTES_PATH = `${API}/routes`;
export const BULLETIN_FEEDS_PATH = `${API}/bulletin/feeds`;
export const BULLETIN_ITEMS_PATH = `${API}/bulletin/items`;
export const BULLETIN_NOTICES_PATH = `${API}/bulletin/notices`;

export const PLACES_PATH = `${API}/places/search`;
export const PLAN_PATH = `${ROUTES_PATH}/plan`;
export const RAINVIEWER_URL = 'https://api.rainviewer.com/public/weather-maps.json';
export const RADAR_ZOOM = 7;
export const RADAR_TILE = 256;
export const RADAR_FRAME_MS = 500;
export const RADAR_REFRESH_MS = 5 * 60_000;
export const RADAR_OPACITY = 0.75;
export const BASEMAP_URL = 'https://tile.openstreetmap.org';
export const PLACE_MIN_CHARS = 3;
export const PLACE_DEBOUNCE_MS = 350;
export const COLD_LOW_C = 10;
export const MIN_TREND_SAMPLES = 3;
export const FORECAST_REFRESH_MS = 15 * 60_000;
export const CAR_REFRESH_MS = 60_000;
export const CAR_HISTORY_HOURS = 24;
export const CAR_HISTORY_STEP_S = 900;
export const CAR_TRIPS_PAGE_SIZE = 10;
export const CAR_WINDOW_TRIPS = 100;
export const CAR_WINDOW_DAYS = 15;
export const DEFAULT_KWH_PER_KM = 0.18;
export const CHARGE_KW = 0.9;
export const ROUTES_REFRESH_MS = 5 * 60_000;
export const BULLETIN_PAGE_SIZE = 20;
export const NOTICE_LEVELS = ['info', 'warning', 'alert'] as const;
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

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

export const VEHICLE_PHOTO_PATH = '/vehicle/car.png';
