<script lang="ts">
  import { Button, EmptyState, Table } from '@dashboard/ui';
  import { untrack } from 'svelte';
  import {
    CAR_REFRESH_MS,
    CAR_TRIPS_PAGE_SIZE,
    CAR_WINDOW_DAYS,
    CHARGE_KW,
    COLD_LOW_C,
    DEFAULT_KWH_PER_KM,
    HOME_TIMEZONE,
    VEHICLE_PHOTO_PATH,
    home
  } from '../constants';
  import type { Forecast, ForecastLoader } from '../weather/types';
  import PlaceInput from '../traffic/PlaceInput.svelte';
  import type { Place, Plan } from '../traffic/types';
  import { attempt } from '../shared/resource.svelte';
  import { formatAgo, formatDateTime, formatDuration, formatNumber } from '../shared/format';
  import LoadState from '../shared/LoadState.svelte';
  import { Resource } from '../shared/resource.svelte';
  import type { RouteList, TrafficApi } from '../traffic/types';
  import { CarStore } from './car.svelte';
  import type { CarApi, Trip } from './types';

  interface Props {
    api: CarApi;
    routesApi: TrafficApi;
    forecast?: ForecastLoader;
    index: number;
    navigate?: (page: string) => void;
  }

  let { api, routesApi, forecast, index, navigate }: Props = $props();

  const photoUrl = new URL(VEHICLE_PHOTO_PATH, import.meta.url).href;
  let photoOk = $state(true);

  const DAYS = CAR_WINDOW_DAYS;
  const MIN_RESERVE = 20;
  const RANGE_FULL_KM = 500;
  const ARC = 263.9;

  const store = new CarStore(untrack(() => api));
  const routeList = new Resource<RouteList>((signal) => untrack(() => routesApi).list(signal));
  const vehicle = $derived(store.vehicle);
  const tripsPage = $derived(store.trips.data);
  const pages = $derived(Math.max(1, Math.ceil((tripsPage?.total ?? 0) / CAR_TRIPS_PAGE_SIZE)));
  const weather = new Resource<Forecast>((signal) =>
    forecast ? untrack(() => forecast)(home, signal) : Promise.reject(new Error('no forecast'))
  );
  const routes = $derived(routeList.data?.routes ?? []);
  const recent = $derived(store.recent.data);
  const nearHome: Place = { label: home.name, latitude: home.latitude, longitude: home.longitude };

  const battery = $derived(vehicle?.batteryPercent ?? 0);
  const capacity = $derived(vehicle?.batteryCapacityKwh ?? 0);
  const phase = $derived(
    vehicle?.charging ? 'Charging' : vehicle?.onTrip ? 'On a trip' : 'Parked'
  );
  const mood = $derived(battery < 25 ? 'running low' : battery < 60 ? 'half full' : 'well charged');

  const perKm = $derived.by(() => {
    const km = recent?.totalDistanceKm ?? 0;
    const kwh = recent?.totalEnergyKwh ?? 0;
    return km > 0 && kwh > 0 ? kwh / km : DEFAULT_KWH_PER_KM;
  });

  const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: HOME_TIMEZONE });
  const daily = $derived.by(() => {
    const totals = new Map<string, number>();
    for (const t of recent?.trips ?? []) {
      const key = dayKey.format(new Date(t.startedAt));
      totals.set(key, (totals.get(key) ?? 0) + t.distanceKm);
    }
    const out: number[] = [];
    for (let i = DAYS - 1; i >= 0; i--) {
      out.push(totals.get(dayKey.format(new Date(Date.now() - i * 86_400_000))) ?? 0);
    }
    return out;
  });
  const peak = $derived(Math.max(1, ...daily));
  const typical = $derived.by(() => {
    const used = daily.filter((d) => d > 0).sort((a, b) => a - b);
    return used.length ? (used[Math.floor(used.length / 2)] ?? 0) : 0;
  });

  const needs = (distanceKm: number) =>
    capacity > 0 ? ((distanceKm * perKm) / capacity) * 100 : 0;

  const cards = $derived(
    routes.map((route) => {
      const km = (route.latest?.distanceM ?? 0) / 1000;
      const need = needs(km);
      const status = !route.latest ? 'PLAN' : battery - need < MIN_RESERVE ? 'CHARGE' : 'OK';
      return {
        id: route.id,
        name: route.name,
        status,
        when: `${route.origin.label} → ${route.destination.label}`,
        need: route.latest
          ? `Needs ${Math.round(need)}% · you have ${Math.round(battery)}%`
          : 'Not sampled yet'
      };
    })
  );

  let origin = $state<Place | null>(null);
  let destination = $state<Place | null>(null);
  let reserve = $state(MIN_RESERVE);
  let planning = $state(false);
  let planError = $state<string | null>(null);
  let planned = $state<Plan | null>(null);

  const here = $derived<Place | null>(
    vehicle && (vehicle.latitude || vehicle.longitude)
      ? { label: `${vehicle.name || vehicle.model} location`, latitude: vehicle.latitude, longitude: vehicle.longitude }
      : null
  );
  const from = $derived(origin ?? here);

  const plan = $derived.by(() => {
    if (!planned) return null;
    const km = planned.distanceM / 1000;
    const uses = needs(km);
    const arrive = battery - uses;
    const chargeTo = Math.min(100, Math.ceil(uses + reserve));
    const missing = Math.max(0, reserve - arrive);
    const minutes = Math.ceil(((missing / 100) * capacity) / CHARGE_KW);
    return {
      km,
      uses,
      arrive,
      minutes: Math.round(planned.durationS / 60),
      delay: Math.round(planned.delayS / 60),
      text:
        arrive >= reserve
          ? 'Covered with the current charge'
          : `Charge to ${chargeTo}% before leaving, or stop for ${minutes} min`
    };
  });

  const sketch = $derived.by(() => {
    const to = destination;
    if (!from || !to || !planned) return null;
    const lonSpan = Math.max(1e-4, Math.abs(to.longitude - from.longitude));
    const latSpan = Math.max(1e-4, Math.abs(to.latitude - from.latitude));
    const scale = Math.min(500 / lonSpan, 150 / latSpan);
    const x = (lon: number) => 300 + (lon - (from.longitude + to.longitude) / 2) * scale;
    const y = (lat: number) => 105 - (lat - (from.latitude + to.latitude) / 2) * scale;
    return {
      x1: x(from.longitude),
      y1: y(from.latitude),
      x2: x(to.longitude),
      y2: y(to.latitude)
    };
  });

  async function runPlan(event: SubmitEvent) {
    event.preventDefault();
    if (!from || !destination) {
      planError = 'Pick a destination from the suggestions first.';
      return;
    }
    planning = true;
    planError = null;
    const result = await attempt(
      () => routesApi.plan(from, destination as Place),
      (error) => (planError = error.message)
    );
    planned = result;
    planning = false;
  }

  const tomorrowLow = $derived(weather.data?.daily.temperature_2m_min[1]);
  const firstRoute = $derived(routes.find((r) => r.active && r.latest));
  const warnings = $derived.by(() => {
    if (!vehicle) return [];
    const out: { title: string; body: string; when: string; tone: string }[] = [];
    if (firstRoute?.latest) {
      const km = firstRoute.latest.distanceM / 1000;
      const need = needs(km);
      const left = battery - need;
      if (left < MIN_RESERVE) {
        out.push({
          title: `Charge before ${firstRoute.name}`,
          body: `${formatNumber(km, 1)} km in ${formatDuration(firstRoute.latest.durationS)} needs about ${formatNumber(need)}% at ${formatNumber(perKm * 100, 1)} kWh/100 km. You would arrive with ${formatNumber(left)}%, so plug in to stay above ${MIN_RESERVE}%.`,
          when: `Tomorrow's first route · ${firstRoute.latest.provider} travel time`,
          tone: 'accent'
        });
      }
    }
    if (tomorrowLow !== undefined && tomorrowLow <= COLD_LOW_C) {
      const loss = Math.round((20 - tomorrowLow) * 1.2);
      out.push({
        title: 'Cold morning ahead',
        body: `Tomorrow's low is ${formatNumber(tomorrowLow)}°C. Expect about ${loss}% less range, roughly ${formatNumber(vehicle.rangeKm * (1 - loss / 100))} km from ${formatNumber(battery)}%.`,
        when: 'Open-Meteo · tomorrow',
        tone: 'accent'
      });
    }
    const ageH = (Date.now() - Date.parse(vehicle.capturedAt)) / 3_600_000;
    if (ageH >= 1) {
      out.push({
        title: `Data is ${formatNumber(ageH)} h old`,
        body: 'The exporter has not reported recently. Battery and position may not reflect the car.',
        when: 'aximote · last capture',
        tone: 'slate'
      });
    }
    if (!vehicle.exporterUp) {
      out.push({
        title: 'Exporter is down',
        body: 'aximote stopped reporting, so every figure on this page is the last known value.',
        when: 'aximote · exporter',
        tone: 'slate'
      });
    }
    if (out.length === 0) {
      out.push({
        title: 'Nothing to act on',
        body: firstRoute?.latest
          ? `${firstRoute.name} tomorrow is covered at ${formatNumber(battery)}% and the data is fresh.`
          : 'The data is fresh. Save a route to get charge warnings for it.',
        when: 'Checked just now',
        tone: 'muted'
      });
    }
    return out;
  });

  const columns = [
    { key: 'when', label: 'Started' },
    { key: 'time', label: 'Duration' },
    { key: 'distance', label: 'Distance', align: 'right' as const },
    { key: 'battery', label: 'Battery', align: 'right' as const },
    { key: 'energy', label: 'Energy', align: 'right' as const },
    { key: 'efficiency', label: 'kWh/100 km', align: 'right' as const }
  ];

  function tripSeconds(trip: Trip): number {
    return (Date.parse(trip.endedAt) - Date.parse(trip.startedAt)) / 1000;
  }

  $effect(() => {
    untrack(() => {
      void store.refresh();
      void routeList.refresh();
      if (forecast) void weather.refresh();
    });
    const timer = setInterval(() => void store.vehicles.refresh(), CAR_REFRESH_MS);
    return () => {
      clearInterval(timer);
      store.stop();
      routeList.stop();
      weather.stop();
    };
  });
</script>

<div class="view">
  <LoadState state={store.vehicles} what="the car" onretry={() => store.refresh()}>
    {#if !vehicle}
      <section class="glass state">
        <EmptyState label="No vehicles" title="No car is reporting" message="The aximote exporter has no vehicles yet." />
      </section>
    {:else}
      <header class="header">
        <div>
          <div class="k">{String(index).padStart(2, '0')} / {vehicle.make} {vehicle.model} · via aximote</div>
          <h1 class="serif">{phase}, <i>{mood}</i></h1>
        </div>
        <span class="mono meta">updated {formatAgo(vehicle.capturedAt)} · exporter {vehicle.exporterUp ? 'live' : 'down'}</span>
      </header>

      {#if (store.vehicles.data?.length ?? 0) > 1}
        <div class="pick">
          {#each store.vehicles.data ?? [] as v (v.vehicleId)}
            <button
              type="button"
              class={['chip', { on: v.vehicleId === vehicle.vehicleId }]}
              onclick={() => store.select(v.vehicleId)}
            >
              {v.name || v.model}
            </button>
          {/each}
        </div>
      {/if}

      <section class="vehicle" aria-label="Vehicle">
        <div class="col">
          <div class="glass card">
            <div class="between">
              <span class="k">Now</span>
              <span class="mono pill">ignition {vehicle.ignitionOn ? 'on' : 'off'}</span>
            </div>
            <span class="headline">{vehicle.onTrip ? 'On a trip' : vehicle.charging ? 'Charging' : 'Not on a trip'}</span>
            <div class="facts">
              <div><div class="k">Speed</div><div class="mono fact">{formatNumber(vehicle.speedKmh)} km/h</div></div>
              <div><div class="k">Outside</div><div class="mono fact">{formatNumber(vehicle.outsideTemperatureC)}°C</div></div>
              <div><div class="k">Odometer</div><div class="mono fact">{formatNumber(vehicle.odometerKm)}</div></div>
            </div>
          </div>
          <div class="glass card grow">
            <div class="between">
              <span class="k">Driving · last {DAYS} days</span>
              <span class="mono small muted">km / day</span>
            </div>
            <div class="bars" aria-hidden="true">
              {#each daily as d, i (i)}
                <span style:height={`${Math.max(3, Math.round((d / peak) * 100))}%`}></span>
              {/each}
            </div>
            <div class="sums">
              <span class="mono">{formatNumber(typical)} km <span class="muted">typical day</span></span>
              <span class="mono">{formatNumber(tripsPage?.totalDistanceKm)} km <span class="muted">total</span></span>
            </div>
          </div>
        </div>

        <div class="render">
          {#if photoOk}
            <img
              class="photo"
              src={photoUrl}
              alt={`${vehicle.make} ${vehicle.model}, side view`}
              onerror={() => (photoOk = false)}
            />
          {:else}
          <svg viewBox="0 0 760 260" role="img" aria-label={`${vehicle.make} ${vehicle.model}, side view`}>
            <g fill="none" stroke="#101014" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
              <path d="M70 188 L70 150 Q72 128 112 120 L232 98 Q290 52 380 50 L494 52 Q566 56 610 100 L664 118 Q694 128 696 156 L696 188 Z" fill="rgba(250,249,247,.7)"></path>
              <path d="M256 100 Q300 66 384 64 L488 66 Q540 70 574 100 Z" fill="rgba(45,129,255,.1)"></path>
              <path d="M392 64 L392 100"></path>
              <path d="M70 160 L696 160" stroke="rgba(16,16,20,.25)"></path>
            </g>
            <g fill="#faf9f7" stroke="#101014" stroke-width="2">
              <circle cx="184" cy="190" r="44"></circle>
              <circle cx="184" cy="190" r="22" fill="rgba(16,16,20,.12)"></circle>
              <circle cx="582" cy="190" r="44"></circle>
              <circle cx="582" cy="190" r="22" fill="rgba(16,16,20,.12)"></circle>
            </g>
          </svg>
          {/if}
          <span class="mono caption">{vehicle.make} {vehicle.model}{vehicle.name && vehicle.name !== vehicle.model && vehicle.name !== `${vehicle.make} ${vehicle.model}` ? ` · ${vehicle.name}` : ''}</span>
        </div>

        <div class="col">
          <div class="glass card battery">
            <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#4a4a52" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="2" y="7" width="18" height="10"></rect>
              <path d="M22 11v2"></path>
              <rect x="4" y="9" width={Math.max(0.5, (Math.min(100, battery) / 100) * 14)} height="6" fill="#4a4a52"></rect>
            </svg>
            <div>
              <div class="k">Battery</div>
              <div class="mono pct">{formatNumber(battery)}%</div>
              <div class="mono small ink74">{formatNumber((battery / 100) * capacity, 1)} of {formatNumber(capacity, 1)} kWh</div>
            </div>
          </div>
          <div class="glass card gauge">
            <div class="k self">Range</div>
            <svg width="200" height="112" viewBox="0 0 200 112" role="img" aria-label={`Range ${formatNumber(vehicle.rangeKm)} kilometres`}>
              <path d="M16 100 A84 84 0 0 1 184 100" fill="none" stroke="rgba(16,16,20,0.162)" stroke-width="12" stroke-linecap="round"></path>
              <path d="M16 100 A84 84 0 0 1 184 100" fill="none" stroke="#1659c4" stroke-width="12" stroke-dasharray={`${Math.min(1, vehicle.rangeKm / RANGE_FULL_KM) * ARC} ${ARC}`}></path>
              <text x="100" y="92" text-anchor="middle" fill="#101014" font-family="Geist Mono, monospace" font-size="34" font-weight="600">{formatNumber(vehicle.rangeKm)}</text>
            </svg>
            <span class="mono small ink74">km estimated</span>
          </div>
        </div>
      </section>

      <section class="routes" aria-labelledby="routes-h">
        <div class="between base">
          <h2 id="routes-h" class="serif">Routes</h2>
          <button type="button" class="link" onclick={() => navigate?.('routes')}>+ New repeating route</button>
        </div>
        <div class="cards">
          {#each cards as c (c.id)}
            <button type="button" class={['glass', 'route', { charge: c.status === 'CHARGE' }]} onclick={() => navigate?.('routes')}>
              <span class="between">
                <span class="rname">{c.name}</span>
                <span class={['mono', 'small', 's-' + c.status.toLowerCase()]}>{c.status}</span>
              </span>
              <span class="mono small muted">{c.when}</span>
              <span class="need">{c.need}</span>
            </button>
          {/each}
          <button type="button" class="glass route" onclick={() => navigate?.('routes')}>
            <span class="between"><span class="rname">Add a place</span><span class="mono small muted">+</span></span>
            <span class="mono small muted">Gym, parents, airport…</span>
            <span class="need">Save it once, get warnings</span>
          </button>
        </div>
      </section>

      <div class="duo">
        <section class="glass plan" aria-labelledby="plan-h">
          <div class="between">
            <h2 id="plan-h">Plan a trip</h2>
            <span class="k">knows you're at {formatNumber(battery)}%</span>
          </div>
          <form class="form" onsubmit={runPlan}>
            <div class="f1"><PlaceInput api={routesApi} label="From" near={nearHome} bind:value={origin} placeholder={here ? here.label : 'Search a place'} /></div>
            <div class="f1"><PlaceInput api={routesApi} label="To" near={nearHome} bind:value={destination} /></div>
            <label class="field f2"><span>Leave</span><input type="text" value="Now · live traffic" disabled /></label>
            <label class="field f2">
              <span>Arrive with at least</span>
              <select bind:value={reserve}>
                <option value={20}>20%</option>
                <option value={10}>10%</option>
                <option value={30}>30%</option>
              </select>
            </label>
            <button type="submit" class="btn" disabled={planning}>{planning ? 'Routing…' : 'Plan trip'}</button>
          </form>
          {#if planError}<p class="plan-error">{planError}</p>{/if}
          <div class="map">
            <svg viewBox="0 0 600 210" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 150 C120 140 160 60 260 70 S420 170 600 120" fill="none" stroke="rgba(16,16,20,0.108)" stroke-width="14"></path>
              <path d="M0 60 C140 90 300 30 600 50" fill="none" stroke="rgba(16,16,20,0.09)" stroke-width="10"></path>
              {#if sketch}
                <line x1={sketch.x1} y1={sketch.y1} x2={sketch.x2} y2={sketch.y2} stroke="#2d81ff" stroke-width="3.5" stroke-dasharray="2 0"></line>
                <circle cx={sketch.x1} cy={sketch.y1} r="7" fill="#f2f1ee" stroke="#2d81ff" stroke-width="3"></circle>
                <circle cx={sketch.x2} cy={sketch.y2} r="7" fill="#2d81ff"></circle>
              {:else}
                <path d="M70 160 C150 150 190 80 280 86 C360 92 420 150 520 110" fill="none" stroke="#2d81ff" stroke-width="3.5" opacity="0.35"></path>
              {/if}
            </svg>
            <span class="glass mono stop">{plan ? (plan.arrive < reserve ? 'charge stop · needed' : 'no charge stop') : 'pick a destination'}</span>
          </div>
          <div class="results">
            <div><div class="k">Distance</div><div class="mono big">{plan ? `${formatNumber(plan.km, 1)} km` : '—'}</div></div>
            <div><div class="k">Time</div><div class="mono big">{plan ? `${plan.minutes} min` : '—'}</div></div>
            <div><div class="k">Uses</div><div class="mono big">{plan ? `${formatNumber(plan.uses)}%` : '—'}</div></div>
            <div><div class="k">Arrive with</div><div class="mono big accent">{plan ? `${formatNumber(plan.arrive)}%` : '—'}</div></div>
            <div><div class="k">Plan</div><div class="ptext">{plan ? plan.text : 'Search a destination and plan the trip'}</div></div>
          </div>
        </section>

        <section class="glass warn" aria-labelledby="warn-h">
          <h2 id="warn-h">Early warnings</h2>
          <ul>
            {#each warnings as w (w.title)}
              <li>
                <span class={['bar', w.tone]}></span>
                <div class="wbody">
                  <span class="wtitle">{w.title}</span>
                  <span class="wtext">{w.body}</span>
                  <span class="mono small muted">{w.when}</span>
                </div>
              </li>
            {/each}
          </ul>
        </section>
      </div>

      <section class="glass trips" aria-labelledby="trips-h">
        <div class="between">
          <h2 id="trips-h">Trips</h2>
          {#if tripsPage}
            <span class="mono small muted">{formatNumber(tripsPage.totalDistanceKm, 1)} km · {formatNumber(tripsPage.totalEnergyKwh, 1)} kWh</span>
          {/if}
        </div>
        <Table {columns} rows={tripsPage?.trips ?? []} rowKey={(t) => t.id} caption="Trips">
          {#snippet row(trip)}
            <td>{formatDateTime(trip.startedAt)}</td>
            <td>{formatDuration(tripSeconds(trip))}</td>
            <td class="num">{formatNumber(trip.distanceKm, 1)} km</td>
            <td class="num">{formatNumber(trip.startBattery)} → {formatNumber(trip.endBattery)}%</td>
            <td class="num">{formatNumber(trip.energyKwh, 1)} kWh</td>
            <td class="num">{formatNumber(trip.efficiencyKwhPer100km, 1)}</td>
          {/snippet}
          {#snippet empty()}<EmptyState quiet title="No trips" message="Trips appear after the car reports a drive." />{/snippet}
        </Table>
        {#if pages > 1}
          <div class="pager">
            <Button size="sm" disabled={store.page <= 1} onclick={() => store.goToPage(store.page - 1)}>Previous</Button>
            <span class="small muted">Page {store.page} of {pages}</span>
            <Button size="sm" disabled={store.page >= pages} onclick={() => store.goToPage(store.page + 1)}>Next</Button>
          </div>
        {/if}
      </section>
    {/if}
  </LoadState>
</div>

<style>
  .view {
    display: flex;
    flex-direction: column;
    gap: 22px;
    min-width: 0;
  }

  .header,
  .between {
    display: flex;
    justify-content: space-between;
  }

  .header {
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 12px;
  }

  h1 {
    margin: 6px 0 0;
    font-size: 56px;
    line-height: 1;
  }

  h1 :global(i) {
    color: var(--accent-ink);
  }

  h2 {
    margin: 0;
    font-family: var(--font-body);
    font-size: 17px;
    font-weight: 600;
    letter-spacing: 0;
  }

  .meta {
    font-size: 12px;
    color: var(--ink-60);
  }

  .small {
    font-size: 11px;
  }

  .muted {
    color: var(--ink-60);
  }

  .ink74 {
    color: var(--ink-74);
  }

  .pick {
    display: flex;
    gap: 6px;
  }

  .state {
    padding: 20px;
  }

  .vehicle {
    display: flex;
    flex-wrap: wrap;
    gap: 18px;
    align-items: stretch;
  }

  .col {
    flex: 1 1 260px;
    display: flex;
    flex-direction: column;
    gap: 18px;
    min-width: 0;
  }

  .card {
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .grow {
    flex: 1 1 auto;
  }

  .pill {
    font-size: 11px;
    padding: 3px 8px;
    background: rgba(45, 129, 255, 0.14);
    color: var(--accent-ink);
  }

  .headline {
    font-size: 20px;
    font-weight: 600;
  }

  .facts {
    display: flex;
    gap: 16px;
  }

  .fact {
    font-size: 18px;
    margin-top: 4px;
  }

  .bars {
    display: flex;
    align-items: flex-end;
    gap: 4px;
    height: 70px;
  }

  .bars span {
    flex: 1 1 0;
    background: rgba(16, 16, 20, 0.55);
  }

  .sums {
    display: flex;
    gap: 18px;
    font-size: 13px;
  }

  .render {
    flex: 2 1 440px;
    position: relative;
    min-height: 380px;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    background: radial-gradient(60% 50% at 50% 62%, rgba(45, 129, 255, 0.1), rgba(242, 241, 238, 0) 72%);
  }

  .photo {
    width: 100%;
    max-width: 820px;
    height: auto;
    mix-blend-mode: multiply;
    filter: drop-shadow(0 30px 30px rgba(16, 16, 20, 0.22));
  }

  .render svg {
    width: 100%;
    max-width: 760px;
    height: auto;
    filter: drop-shadow(0 30px 30px rgba(16, 16, 20, 0.2));
  }

  .caption {
    position: absolute;
    left: 18px;
    bottom: 16px;
    font-size: 11px;
    color: var(--ink-60);
  }

  .battery {
    flex-direction: row;
    gap: 16px;
    align-items: center;
    background: linear-gradient(160deg, rgba(16, 16, 20, 0.16), rgba(16, 16, 20, 0.072));
  }

  .pct {
    font-size: 30px;
    font-weight: 600;
    margin-top: 2px;
  }

  .gauge {
    align-items: center;
    gap: 4px;
    background: linear-gradient(160deg, rgba(22, 89, 196, 0.15), rgba(16, 16, 20, 0.072));
  }

  .self {
    align-self: flex-start;
  }

  .routes {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .base {
    align-items: baseline;
  }

  .routes h2 {
    font-family: var(--font-display);
    font-size: 30px;
    font-weight: 400;
    letter-spacing: -0.03em;
  }

  .link {
    border: 0;
    background: none;
    padding: 0;
    font: inherit;
    font-size: 14px;
    color: var(--accent-ink);
    cursor: pointer;
  }

  .cards {
    display: flex;
    gap: 14px;
    overflow-x: auto;
    padding-bottom: 4px;
  }

  .route {
    flex: 0 0 260px;
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    color: var(--ink);
    text-align: left;
    font: inherit;
    cursor: pointer;
    border-color: rgba(16, 16, 20, 0.162);
  }

  .route.charge {
    border-color: rgba(22, 89, 196, 0.35);
  }

  .rname {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 600;
    font-size: 15px;
  }

  .need {
    font-size: 13px;
    color: var(--ink-74);
  }

  .s-charge {
    color: var(--accent-ink);
  }

  .s-ok {
    color: var(--graphite);
  }

  .s-plan {
    color: var(--slate);
  }

  .duo {
    display: flex;
    flex-wrap: wrap;
    gap: 18px;
  }

  .plan {
    position: relative;
    z-index: 10;
    flex: 3 1 520px;
    padding: 22px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .form {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 12px;
  }

  .btn {
    min-height: 44px;
    padding: 0 18px;
    border: 1px solid var(--ink);
    background: var(--ink);
    color: var(--raised);
    font: inherit;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
  }

  .btn:disabled {
    opacity: 0.6;
    cursor: default;
  }

  .plan-error {
    margin: 0;
    font-size: 13px;
    color: var(--danger);
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 12px;
    color: var(--ink-60);
  }

  .f1 {
    flex: 1 1 180px;
  }

  .f2 {
    flex: 0 1 150px;
  }

  .field input,
  .field select {
    min-height: 44px;
    padding: 0 12px;
    border: 1px solid rgba(16, 16, 20, 0.18);
    background: rgba(16, 16, 20, 0.04);
    color: var(--ink);
    font: inherit;
    font-size: 14px;
  }

  .map {
    position: relative;
    height: 210px;
    overflow: hidden;
    background: #e9e8e4;
    border: 1px solid rgba(16, 16, 20, 0.108);
  }

  .map svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  .stop {
    position: absolute;
    left: 286px;
    top: 46px;
    padding: 6px 10px;
    font-size: 11px;
    color: var(--graphite);
  }

  .results {
    display: flex;
    flex-wrap: wrap;
    gap: 22px;
  }

  .big {
    font-size: 20px;
    margin-top: 4px;
  }

  .big.accent {
    color: var(--accent-ink);
  }

  .ptext {
    font-size: 15px;
    margin-top: 6px;
  }

  .warn {
    align-self: flex-start;
    flex: 2 1 340px;
    padding: 22px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .warn ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .warn li {
    display: flex;
    gap: 12px;
    padding: 12px;
    background: rgba(16, 16, 20, 0.04);
  }

  .bar {
    flex: 0 0 auto;
    width: 4px;
    background: var(--slate);
  }

  .bar.accent {
    background: var(--accent-ink);
  }

  .bar.muted {
    background: #8a8a94;
  }

  .wbody {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .wtitle {
    font-size: 14px;
    font-weight: 600;
  }

  .wtext {
    font-size: 13px;
    color: var(--ink-74);
    line-height: 1.45;
  }

  .trips {
    padding: 22px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .num {
    text-align: right;
    font-family: var(--font-mono);
  }

  .pager {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 8px;
  }
</style>
