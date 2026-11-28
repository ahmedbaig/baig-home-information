import type { ApiClient } from '@dashboard/sdk';
import { ROUTES_PATH } from '../constants';
import type { Route, RouteList, RouteSample, TrafficApi, Trend } from './types';

export function trafficApi(client: ApiClient): TrafficApi {
  const one = (id: string) => `${ROUTES_PATH}/${encodeURIComponent(id)}`;
  return {
    async list(signal) {
      const res = await client.get<Partial<RouteList>>(ROUTES_PATH, { signal });
      return { routes: res.routes ?? [], provider: res.provider ?? '', slotMinutes: res.slotMinutes ?? 15 };
    },
    async create(input) {
      const res = await client.post<{ route: Route }>(ROUTES_PATH, input);
      return res.route;
    },
    async update(id, input) {
      const res = await client.put<{ route: Route }>(one(id), input);
      return res.route;
    },
    async remove(id) {
      await client.delete(one(id));
    },
    async sample(id) {
      const res = await client.post<{ sample: RouteSample }>(`${one(id)}/sample`, {});
      return res.sample;
    },
    async trend(id, weekday, signal) {
      const query = weekday === null ? { allDays: true } : { weekday };
      const res = await client.get<Partial<Trend>>(`${one(id)}/trend`, { query, signal });
      return {
        weekday: res.weekday ?? weekday ?? 0,
        slotMinutes: res.slotMinutes ?? 15,
        slots: res.slots ?? [],
        best: res.best
      };
    }
  };
}
