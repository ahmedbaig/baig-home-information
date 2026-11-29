export interface Place {
  label: string;
  latitude: number;
  longitude: number;
}

export interface RouteSample {
  id: string;
  sampledAt: string;
  weekday: number;
  slot: number;
  durationS: number;
  typicalS: number;
  delayS: number;
  distanceM: number;
  provider: string;
}

export interface Route {
  id: string;
  name: string;
  origin: Place;
  destination: Place;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  latest?: RouteSample;
}

export interface SlotTrend {
  slot: number;
  label: string;
  samples: number;
  averageS: number;
  minS: number;
  maxS: number;
  slopeSPerDay: number;
  predictedS: number;
  typicalS: number;
}

export interface Trend {
  weekday: number;
  slotMinutes: number;
  slots: SlotTrend[];
  best?: SlotTrend;
}

export interface RouteList {
  routes: Route[];
  provider: string;
  slotMinutes: number;
}

export interface RouteInput {
  name: string;
  origin: Place;
  destination: Place;
  active?: boolean;
}

export interface Plan {
  durationS: number;
  typicalS: number;
  delayS: number;
  distanceM: number;
  provider: string;
}

export interface RouteForm {
  name: string;
  origin: Place | null;
  destination: Place | null;
}

export interface TrafficApi {
  list(signal: AbortSignal): Promise<RouteList>;
  create(input: RouteInput): Promise<Route>;
  update(id: string, input: RouteInput): Promise<Route>;
  remove(id: string): Promise<void>;
  sample(id: string): Promise<RouteSample>;
  trend(id: string, weekday: number | null, signal: AbortSignal): Promise<Trend>;
  search(q: string, near: Place, signal: AbortSignal): Promise<Place[]>;
  plan(origin: Place, destination: Place): Promise<Plan>;
}
