import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { devLogin, startMock } from './helpers.ts';

let base = '';
let stop: () => Promise<void>;

beforeAll(async () => {
  ({ base, stop } = await startMock());
});

afterAll(() => stop());

describe('weather feature', () => {
  it('returns a 7 day forecast for any signed in user', async () => {
    const cookie = await devLogin(base, []);
    const res = await fetch(`${base}/api/v1/information/weather/forecast?lat=-33.87&lon=151.21`, {
      headers: { cookie }
    });
    const body = (await res.json()) as { latitude: number; daily: { time: string[] } };

    expect(res.status).toBe(200);
    expect(body.latitude).toBe(-33.87);
    expect(body.daily.time).toHaveLength(7);
  });

  it('answers 400 without lat and lon, like the weather service', async () => {
    const cookie = await devLogin(base, []);
    const res = await fetch(`${base}/api/v1/information/weather/forecast`, { headers: { cookie } });
    const body = (await res.json()) as { errors: { fields: { field: string }[] }[] };

    expect(res.status).toBe(400);
    expect(body.errors[0]?.fields.map((f) => f.field)).toEqual(['lat', 'lon']);
  });

  it('rejects coordinates that are not numbers', async () => {
    const cookie = await devLogin(base, []);
    const res = await fetch(`${base}/api/v1/information/weather/forecast?lat=abc&lon=151`, {
      headers: { cookie }
    });

    expect(res.status).toBe(400);
  });

  it('needs a session', async () => {
    const res = await fetch(`${base}/api/v1/information/weather/forecast?lat=1&lon=2`);
    expect(res.status).toBe(401);
  });
});
