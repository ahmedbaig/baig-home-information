import type { ApiError } from '@dashboard/sdk';
import { attempt, Resource } from '../shared/resource.svelte';
import type { Place, Route, RouteForm, RouteList, TrafficApi, Trend } from './types';

export const HEAT_WEEKDAYS = [1, 2, 3, 4, 5];

export function parsePlace(label: string, coords: string): Place | null {
  const [lat, lon] = coords.split(',').map((part) => Number(part.trim()));
  if (!label.trim() || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (Math.abs(lat ?? 0) > 90 || Math.abs(lon ?? 0) > 180) return null;
  return { label: label.trim(), latitude: lat ?? 0, longitude: lon ?? 0 };
}

export function emptyForm(): RouteForm {
  return { name: '', originLabel: '', originCoords: '', destinationLabel: '', destinationCoords: '' };
}

export class TrafficStore {
  readonly list: Resource<RouteList>;
  readonly trend: Resource<Trend>;
  selectedId = $state<string | null>(null);
  weekday = $state<number | null>(new Date().getDay());
  trends = $state<Record<string, Trend>>({});
  heat = $state<(Trend | null)[]>([]);
  busy = $state(false);
  error = $state<ApiError | null>(null);
  formError = $state<string | null>(null);

  readonly #api: TrafficApi;

  constructor(api: TrafficApi) {
    this.#api = api;
    this.list = new Resource((signal) => api.list(signal));
    this.trend = new Resource((signal) =>
      this.selectedId
        ? api.trend(this.selectedId, this.weekday, signal)
        : Promise.resolve({ weekday: 0, slotMinutes: 15, slots: [] })
    );
  }

  get routes(): Route[] {
    return this.list.data?.routes ?? [];
  }

  get selected(): Route | null {
    return this.routes.find((r) => r.id === this.selectedId) ?? null;
  }

  async refresh(): Promise<void> {
    await this.list.refresh();
    if (!this.selectedId && this.routes[0]) this.selectedId = this.routes[0].id;
    await Promise.all([this.loadTrends(), this.loadHeat()]);
  }

  async loadTrends(): Promise<void> {
    const signal = new AbortController().signal;
    const entries = await Promise.all(
      this.routes.map(async (route) => {
        const trend = await attempt(() => this.#api.trend(route.id, this.weekday, signal), () => {});
        return [route.id, trend] as const;
      })
    );
    this.trends = Object.fromEntries(entries.filter((e): e is [string, Trend] => e[1] !== null));
  }

  async loadHeat(): Promise<void> {
    const id = this.selectedId;
    if (!id) {
      this.heat = [];
      return;
    }
    const signal = new AbortController().signal;
    this.heat = await Promise.all(
      HEAT_WEEKDAYS.map((day) => attempt(() => this.#api.trend(id, day, signal), () => {}))
    );
  }

  async select(id: string): Promise<void> {
    this.selectedId = id;
    await this.loadHeat();
  }

  async setWeekday(day: number | null): Promise<void> {
    this.weekday = day;
    await this.trend.refresh();
  }

  async create(form: RouteForm): Promise<boolean> {
    const origin = parsePlace(form.originLabel, form.originCoords);
    const destination = parsePlace(form.destinationLabel, form.destinationCoords);
    if (!form.name.trim() || !origin || !destination) {
      this.formError = 'Give the route a name and both places as "label" plus "lat, lon".';
      return false;
    }
    this.formError = null;
    const route = await this.#run(() => this.#api.create({ name: form.name.trim(), origin, destination }));
    if (!route) return false;
    await this.list.refresh();
    await this.select(route.id);
    return true;
  }

  async toggle(route: Route): Promise<void> {
    await this.#run(() =>
      this.#api.update(route.id, {
        name: route.name,
        origin: route.origin,
        destination: route.destination,
        active: !route.active
      })
    );
    await this.list.refresh();
  }

  async remove(route: Route): Promise<void> {
    await this.#run(() => this.#api.remove(route.id));
    if (this.selectedId === route.id) this.selectedId = null;
    await this.refresh();
  }

  async sample(route: Route): Promise<void> {
    await this.#run(() => this.#api.sample(route.id));
    await this.refresh();
  }

  stop(): void {
    this.list.stop();
    this.trend.stop();
  }

  async #run<T>(task: () => Promise<T>): Promise<T | null> {
    this.busy = true;
    this.error = null;
    const result = await attempt(task, (error) => (this.error = error));
    this.busy = false;
    return result;
  }
}
