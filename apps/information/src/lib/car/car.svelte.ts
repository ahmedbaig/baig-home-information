import { CAR_HISTORY_HOURS } from '../constants';
import { Resource } from '../shared/resource.svelte';
import type { CarApi, HistoryPoint, TripsPage, Vehicle } from './types';

export class CarStore {
  readonly vehicles: Resource<Vehicle[]>;
  readonly history: Resource<HistoryPoint[]>;
  readonly trips: Resource<TripsPage>;
  selectedId = $state<string | null>(null);
  page = $state(1);

  readonly #api: CarApi;

  constructor(api: CarApi) {
    this.#api = api;
    this.vehicles = new Resource((signal) => api.vehicles(signal));
    this.history = new Resource((signal) => this.#loadHistory(signal));
    this.trips = new Resource((signal) => this.#loadTrips(signal));
  }

  get vehicle(): Vehicle | null {
    const list = this.vehicles.data ?? [];
    return list.find((v) => v.vehicleId === this.selectedId) ?? list[0] ?? null;
  }

  async refresh(): Promise<void> {
    await this.vehicles.refresh();
    if (!this.selectedId) this.selectedId = this.vehicles.data?.[0]?.vehicleId ?? null;
    if (this.selectedId) await Promise.all([this.history.refresh(), this.trips.refresh()]);
  }

  async select(id: string): Promise<void> {
    this.selectedId = id;
    this.page = 1;
    this.history.data = null;
    this.trips.data = null;
    await Promise.all([this.history.refresh(), this.trips.refresh()]);
  }

  async goToPage(page: number): Promise<void> {
    this.page = Math.max(1, page);
    await this.trips.refresh();
  }

  stop(): void {
    this.vehicles.stop();
    this.history.stop();
    this.trips.stop();
  }

  #loadHistory(signal: AbortSignal): Promise<HistoryPoint[]> {
    const id = this.selectedId;
    if (!id) return Promise.resolve([]);
    const to = new Date();
    const from = new Date(to.getTime() - CAR_HISTORY_HOURS * 3_600_000);
    return this.#api.history(id, from.toISOString(), to.toISOString(), signal);
  }

  #loadTrips(signal: AbortSignal): Promise<TripsPage> {
    const id = this.selectedId;
    if (!id) return Promise.resolve({ trips: [], total: 0, totalDistanceKm: 0, totalEnergyKwh: 0 });
    return this.#api.trips(id, this.page, signal);
  }
}
