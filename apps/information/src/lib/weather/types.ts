export interface Forecast {
  latitude: number;
  longitude: number;
  timezone: string;
  fetchedAt: string;
  current: {
    time: string;
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    weather_code: number;
    wind_speed_10m: number;
    wind_direction_10m: number;
    precipitation: number;
    uv_index: number;
    is_day: number;
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
    precipitation_sum: number[];
    uv_index_max: number[];
    sunrise: string[];
    sunset: string[];
  };
  hourly?: {
    time: string[];
    temperature_2m: number[];
    weather_code: number[];
    precipitation_probability: number[];
  };
  airQuality?: {
    us_aqi: number;
    pm2_5: number;
    pm10: number;
    ozone: number;
  };
}

export interface Place {
  name: string;
  latitude: number;
  longitude: number;
}

export type ForecastLoader = (place: Place, signal: AbortSignal) => Promise<Forecast>;

export interface DaySummary {
  date: string;
  code: number;
  max: number;
  min: number;
  rainChance: number;
}

export type ForecastStatus = 'idle' | 'loading' | 'ready' | 'error';

export type Sky = 'clear' | 'partly' | 'cloud' | 'fog' | 'rain' | 'storm';

export interface Zone {
  id: string;
  label: string;
}

export interface ZoneTime {
  time: string;
  date: string;
  minutes: number;
  offsetMinutes: number;
}
