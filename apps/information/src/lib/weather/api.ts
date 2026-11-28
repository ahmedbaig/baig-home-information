import type { ApiClient } from '@dashboard/sdk';
import { FORECAST_PATH } from '../constants';
import type { Forecast, ForecastLoader } from './types';

export function forecastLoader(client: ApiClient): ForecastLoader {
  return (place, signal) =>
    client.get<Forecast>(FORECAST_PATH, {
      query: { lat: place.latitude, lon: place.longitude },
      signal
    });
}
