export interface Vehicle {
  vehicleId: string;
  name: string;
  make: string;
  model: string;
  batteryPercent: number;
  batteryCapacityKwh: number;
  rangeKm: number;
  odometerKm: number;
  speedKmh: number;
  bearingDegrees: number;
  latitude: number;
  longitude: number;
  outsideTemperatureC: number;
  ignitionOn: boolean;
  onTrip: boolean;
  charging: boolean;
  capturedAt: string;
  exporterUp: boolean;
}

export interface HistoryPoint {
  time: string;
  batteryPercent: number;
  rangeKm: number;
  outsideTemperatureC: number;
}

export interface Trip {
  id: string;
  vehicleId: string;
  startedAt: string;
  endedAt: string;
  distanceKm: number;
  startBattery: number;
  endBattery: number;
  energyKwh: number;
  efficiencyKwhPer100km: number;
  maxSpeedKmh: number;
  startLatitude: number;
  startLongitude: number;
  endLatitude: number;
  endLongitude: number;
}

export interface VehiclesResponse {
  vehicles?: Vehicle[];
}

export interface VehicleResponse {
  vehicle?: Vehicle;
}

export interface HistoryResponse {
  points?: HistoryPoint[];
  stepSeconds?: number;
}

export interface TripsResponse {
  trips?: Trip[];
  total?: string;
  totalDistanceKm?: number;
  totalEnergyKwh?: number;
}

export interface TripsPage {
  trips: Trip[];
  total: number;
  totalDistanceKm: number;
  totalEnergyKwh: number;
}

export interface CarApi {
  vehicles(signal: AbortSignal): Promise<Vehicle[]>;
  history(id: string, from: string, to: string, signal: AbortSignal): Promise<HistoryPoint[]>;
  trips(id: string, page: number, signal: AbortSignal): Promise<TripsPage>;
  tripsSince(id: string, from: string, signal: AbortSignal): Promise<TripsPage>;
}
