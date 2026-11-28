import type { ApiClient } from '@dashboard/sdk';
import { CAR_HISTORY_STEP_S, CAR_TRIPS_PAGE_SIZE, VEHICLES_PATH } from '../constants';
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
    async trips(id, page, signal) {
      const res = await client.get<TripsResponse>(
        `${VEHICLES_PATH}/${encodeURIComponent(id)}/trips`,
        { query: { page, pageSize: CAR_TRIPS_PAGE_SIZE }, signal }
      );
      return {
        trips: res.trips ?? [],
        total: toInt(res.total),
        totalDistanceKm: res.totalDistanceKm ?? 0,
        totalEnergyKwh: res.totalEnergyKwh ?? 0
      };
    }
  };
}
