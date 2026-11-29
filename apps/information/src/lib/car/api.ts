import type { ApiClient } from '@dashboard/sdk';
import { CAR_HISTORY_STEP_S, CAR_TRIPS_PAGE_SIZE, CAR_WINDOW_TRIPS, VEHICLES_PATH } from '../constants';
import { toInt } from '../shared/format';
import type { CarApi, HistoryResponse, TripsResponse, VehiclesResponse } from './types';

export function carApi(client: ApiClient): CarApi {
  return {
    async vehicles(signal) {
      const res = await client.get<VehiclesResponse>(VEHICLES_PATH, { signal });
      return res.vehicles ?? [];
    },
    async history(id, from, to, signal) {
      const res = await client.get<HistoryResponse>(
        `${VEHICLES_PATH}/${encodeURIComponent(id)}/history`,
        { query: { from, to, stepSeconds: CAR_HISTORY_STEP_S }, signal }
      );
      return res.points ?? [];
    },
    trips: (id, page, signal) => pageOf(id, { page: Math.max(0, page - 1), pageSize: CAR_TRIPS_PAGE_SIZE }, signal),
    tripsSince: (id, from, signal) => pageOf(id, { from, pageSize: CAR_WINDOW_TRIPS }, signal)
  };

  async function pageOf(id: string, query: Record<string, string | number>, signal: AbortSignal) {
    const res = await client.get<TripsResponse>(`${VEHICLES_PATH}/${encodeURIComponent(id)}/trips`, {
      query,
      signal
    });
    return {
      trips: res.trips ?? [],
      total: toInt(res.total),
      totalDistanceKm: res.totalDistanceKm ?? 0,
      totalEnergyKwh: res.totalEnergyKwh ?? 0
    };
  }
}
