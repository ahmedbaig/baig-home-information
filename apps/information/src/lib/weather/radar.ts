import { RADAR_TILE } from '../constants';

export interface RadarFrame {
  time: number;
  path: string;
  nowcast: boolean;
}

export interface RadarFeed {
  host: string;
  frames: RadarFrame[];
  infrared: RadarFrame[];
}

export interface TileSpot {
  x: number;
  y: number;
  left: number;
  top: number;
}

interface RawFrame {
  time: number;
  path: string;
}

interface RawFeed {
  host?: string;
  radar?: { past?: RawFrame[]; nowcast?: RawFrame[] };
  satellite?: { infrared?: RawFrame[] };
}

export function parseFeed(raw: RawFeed): RadarFeed {
  const past = (raw.radar?.past ?? []).map((f) => ({ ...f, nowcast: false }));
  const next = (raw.radar?.nowcast ?? []).map((f) => ({ ...f, nowcast: true }));
  const infrared = (raw.satellite?.infrared ?? []).map((f) => ({ ...f, nowcast: false }));
  return { host: raw.host ?? '', frames: [...past, ...next], infrared };
}

export function project(lat: number, lon: number, zoom: number): { x: number; y: number } {
  const size = RADAR_TILE * 2 ** zoom;
  const rad = (lat * Math.PI) / 180;
  return {
    x: ((lon + 180) / 360) * size,
    y: ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * size
  };
}

export function tilesFor(
  lat: number,
  lon: number,
  zoom: number,
  width: number,
  height: number
): TileSpot[] {
  const c = project(lat, lon, zoom);
  const x0 = c.x - width / 2;
  const y0 = c.y - height / 2;
  const max = 2 ** zoom;
  const out: TileSpot[] = [];
  for (let ty = Math.floor(y0 / RADAR_TILE); ty <= Math.floor((y0 + height) / RADAR_TILE); ty++) {
    for (let tx = Math.floor(x0 / RADAR_TILE); tx <= Math.floor((x0 + width) / RADAR_TILE); tx++) {
      if (ty < 0 || ty >= max) continue;
      out.push({
        x: ((tx % max) + max) % max,
        y: ty,
        left: Math.round(tx * RADAR_TILE - x0),
        top: Math.round(ty * RADAR_TILE - y0)
      });
    }
  }
  return out;
}
