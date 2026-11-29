<script lang="ts">
  import { EmptyState } from '@dashboard/ui';
  import { untrack } from 'svelte';
  import type { CarApi } from '../car/types';
  import { CAR_WINDOW_DAYS, DEFAULT_KWH_PER_KM, MIN_TREND_SAMPLES, ROUTES_REFRESH_MS, home } from '../constants';
  import { formatAgo, formatDuration, formatNumber } from '../shared/format';
  import { Resource } from '../shared/resource.svelte';
  import PlaceInput from './PlaceInput.svelte';
  import { emptyForm, TrafficStore } from './traffic.svelte';
  import type { SlotTrend, TrafficApi, Trend } from './types';

  interface Props {
    api: TrafficApi;
    carApi?: CarApi;
    index: number;
  }

  let { api, carApi, index }: Props = $props();

  const nearHome = { label: home.name, latitude: home.latitude, longitude: home.longitude };
  const LINE_COLORS = ['#101014', '#2D81FF', '#82828A'];
  const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const HEAT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const HEAT_FROM = 390;
  const HEAT_TO = 570;

  const store = new TrafficStore(untrack(() => api));
  const capacity = new Resource<{ kwh: number; perKm: number }>(async (signal) => {
    const car = untrack(() => carApi);
    const first = ((await car?.vehicles(signal)) ?? [])[0];
    if (!car || !first) return { kwh: 0, perKm: DEFAULT_KWH_PER_KM };
    const from = new Date(Date.now() - CAR_WINDOW_DAYS * 86_400_000).toISOString();
    const recent = await car.tripsSince(first.vehicleId, from, signal);
    const perKm =
      recent.totalDistanceKm > 0 && recent.totalEnergyKwh > 0
        ? recent.totalEnergyKwh / recent.totalDistanceKm
        : DEFAULT_KWH_PER_KM;
    return { kwh: first.batteryCapacityKwh, perKm };
  });
  let form = $state(emptyForm());
  let adding = $state(false);

  const routes = $derived(store.routes);
  const slotMinutes = $derived(store.list.data?.slotMinutes ?? 15);
  const selected = $derived(store.selected);

  const clock = (slot: number) => {
    const m = slot * slotMinutes;
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  };

  const sampled = (trend: Trend | undefined): SlotTrend[] =>
    (trend?.slots ?? []).filter((s) => s.samples > 0);

  const series = $derived(
    routes.map((route, i) => ({
      route,
      color: LINE_COLORS[i % LINE_COLORS.length] ?? '#101014',
      dash: i % LINE_COLORS.length === 2 ? '5 4' : '0',
      slots: sampled(store.trends[route.id])
    }))
  );
  const allSlots = $derived(series.flatMap((s) => s.slots));
  const firstSlot = $derived(Math.min(...allSlots.map((s) => s.slot)));
  const lastSlot = $derived(Math.max(...allSlots.map((s) => s.slot)));
  const topS = $derived(Math.max(1, ...allSlots.map((s) => s.averageS)));
  const samples = $derived(allSlots.reduce((sum, s) => sum + s.samples, 0));

  const lines = $derived(
    series.map((s) => ({
      ...s,
      d: s.slots
        .map((p, i) => {
          const x = lastSlot === firstSlot ? 300 : ((p.slot - firstSlot) / (lastSlot - firstSlot)) * 600;
          const y = 210 - (p.averageS / topS) * 190;
          return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
        })
        .join(' ')
    }))
  );
  const ticks = $derived(
    allSlots.length === 0
      ? []
      : Array.from({ length: 6 }, (_, i) => clock(Math.round(firstSlot + ((lastSlot - firstSlot) * i) / 5)))
  );

  const pick = $derived.by(() => {
    const options = series
      .filter((s) => store.trends[s.route.id]?.best)
      .map((s) => ({ ...s, best: store.trends[s.route.id]?.best as SlotTrend }));
    options.sort((a, b) => a.best.predictedS - b.best.predictedS);
    return options[0] ?? null;
  });
  const slowest = $derived(pick ? Math.max(...pick.slots.map((s) => s.averageS)) : 0);
  const gapMin = $derived(pick ? Math.round((slowest - pick.best.predictedS) / 60) : 0);
  const weekRise = $derived(pick ? Math.round((pick.best.slopeSPerDay * 7) / 60) : 0);
  const spread = $derived(pick ? Math.round((pick.best.maxS - pick.best.minS) / 120) : 0);
  const batteryUsed = $derived.by(() => {
    const km = (pick?.route.latest?.distanceM ?? 0) / 1000;
    const kwh = capacity.data?.kwh ?? 0;
    const perKm = capacity.data?.perKm ?? DEFAULT_KWH_PER_KM;
    return km > 0 && kwh > 0 ? Math.round(((km * perKm) / kwh) * 100) : null;
  });
  const ready = $derived(!!pick && pick.best.samples >= MIN_TREND_SAMPLES);
  const daysToTrend = $derived(pick ? Math.max(1, (MIN_TREND_SAMPLES - pick.best.samples) * 7) : 0);
  const bestSlot = $derived(pick ? ((pick.best.slot - firstSlot) / Math.max(1, lastSlot - firstSlot)) * 600 : 0);

  const heatCols = $derived(
    (store.heat.find((t) => t)?.slots ?? []).filter((s) => {
      const m = s.slot * slotMinutes;
      return m >= HEAT_FROM && m <= HEAT_TO;
    })
  );
  const heat = $derived(
    HEAT_DAYS.map((day, i) => ({
      day,
      cells: (heatCols.length ? heatCols : Array.from({ length: 12 }, (_, k) => ({ slot: -k }))).map((col) => {
        const cell = store.heat[i]?.slots.find((s) => s.slot === col.slot);
        if (!cell || cell.samples === 0) return 'rgba(16,16,20,.05)';
        const over = Math.min(1, Math.max(0, (cell.averageS / Math.max(1, cell.typicalS) - 1) / 0.6));
        return `rgba(22,89,196,${(0.1 + over * 0.85).toFixed(2)})`;
      })
    }))
  );

  async function save(event: SubmitEvent) {
    event.preventDefault();
    if (await store.create(form)) {
      form = emptyForm();
      adding = false;
    }
  }

  $effect(() => {
    untrack(() => {
      void store.refresh();
      void capacity.refresh();
    });
    const timer = setInterval(() => void store.refresh(), ROUTES_REFRESH_MS);
    return () => {
      clearInterval(timer);
      store.stop();
      capacity.stop();
    };
  });
</script>

<div class="view">
  <header class="header">
    <div>
      <div class="k">{String(index).padStart(2, '0')} / Traffic samples → trend per route</div>
      <h1 class="serif">Best way <i>there</i></h1>
    </div>
    <div class="aside">
      <span class="tag">
        {samples > 0
          ? `${formatNumber(samples)} sample${samples === 1 ? '' : 's'}${store.list.data?.provider ? ` · ${store.list.data.provider}` : ''}`
          : 'No samples yet · fills as samples arrive'}
      </span>
      <button type="button" class="btn primary" onclick={() => (adding = !adding)}>
        {adding ? 'Cancel' : 'Add route'}
      </button>
    </div>
  </header>

  {#if store.error}
    <section class="glass pad"><p class="error">{store.error.message}</p></section>
  {/if}

  {#if adding}
    <section class="glass pad lift">
      <form class="form" onsubmit={save}>
        <label class="field"><span>Name</span><input bind:value={form.name} placeholder="Home to office" /></label>
        <PlaceInput {api} label="From" near={nearHome} bind:value={form.origin} />
        <PlaceInput {api} label="To" near={nearHome} bind:value={form.destination} />
        {#if store.formError}<p class="error wide">{store.formError}</p>{/if}
        <div class="wide">
          <button type="submit" class="btn primary" disabled={store.busy}>Save route</button>
        </div>
      </form>
    </section>
  {/if}

  <section class="glass reco" aria-label="Recommendation">
    <div class="lead">
      <span class="k">
        {DAY_NAMES[store.weekday ?? new Date().getDay()]} · {pick ? `${pick.route.origin.label} → ${pick.route.destination.label}` : 'waiting for samples'}
      </span>
      {#if pick && !ready}
        <span class="serif headline">Collecting <i>samples</i></span>
        <span class="muted body">
          {pick.best.samples} of {MIN_TREND_SAMPLES} samples for the {pick.best.label} slot on {DAY_NAMES[store.weekday ?? new Date().getDay()]}s. First trend after about {daysToTrend} days, one new sample per slot each week.
        </span>
      {:else if pick}
        <span class="serif headline">Leave <i>{pick.best.label}</i> via {pick.route.name}</span>
        <span class="muted body">
          {gapMin > 0 ? `${gapMin} min faster than the slowest slot.` : 'No slot beats the others yet.'}
          Trend for this slot is {weekRise >= 0 ? 'rising' : 'falling'} about {Math.abs(weekRise)} min a week{weekRise > 0 ? ', so the gap is growing' : ''}.
        </span>
      {:else}
        <span class="serif headline">Leave <i>when samples say</i></span>
        <span class="muted body">
          {routes.length === 0
            ? 'Save a route and the sampler starts measuring travel time every 15 minutes.'
            : 'Routes are saved. A recommendation appears once a slot has samples.'}
        </span>
      {/if}
    </div>
    <div class="tiles side">
      <div class="tile">
        <span class="k">Drive</span>
        <span class="mono big">{pick ? formatDuration(ready ? pick.best.predictedS : pick.best.averageS) : '—'}</span>
        <span class="muted note">{ready ? `±${spread} min usual spread` : pick ? 'latest sample' : 'usual spread'}</span>
      </div>
      <div class="tile">
        <span class="k">Battery used</span>
        <span class="mono big">{batteryUsed === null ? '—' : `${batteryUsed}%`}</span>
        <span class="muted note">from Car page</span>
      </div>
    </div>
  </section>

  <div class="duo">
    <section class="glass chart" aria-labelledby="dep-h">
      <div class="between">
        <h2 id="dep-h">Trip time by departure</h2>
        <div class="legend">
          {#each series as s (s.route.id)}
            <button type="button" class={['mono', 'legend-item', { on: s.route.id === store.selectedId }]} onclick={() => store.select(s.route.id)}>
              <span class="swatch" style:background={s.color}></span>{s.route.name}
            </button>
          {/each}
        </div>
      </div>
      <svg viewBox="0 0 600 220" preserveAspectRatio="none" role="img" aria-label="Trip time per route by departure slot">
        {#each lines as l (l.route.id)}
          <path d={l.d} fill="none" stroke={l.color} stroke-width="2" stroke-dasharray={l.dash}></path>
        {/each}
        {#if pick && ready}
          <line x1={bestSlot} y1="0" x2={bestSlot} y2="220" stroke="#2D81FF" stroke-width="1" stroke-dasharray="3 3"></line>
          <text x={bestSlot + 6} y="14" font-family="Geist Mono, monospace" font-size="11" fill="#1659C4">best · {pick.best.label}</text>
        {/if}
      </svg>
      {#if pick && !ready}
        <p class="mono muted note">Collecting samples · first trend after about {daysToTrend} days</p>
      {/if}
      <div class="mono muted axis">
        {#each lastSlot === firstSlot ? ticks.slice(0, 1) : ticks as t, i (i)}<span>{t}</span>{/each}
        {#if ticks.length === 0}<span>No sampled slots for this weekday yet</span>{/if}
      </div>
    </section>

    <section class="glass how" aria-labelledby="model-h">
      <h2 id="model-h">How it decides</h2>
      <ol>
        <li>Every {slotMinutes} minutes, ask a traffic API for live travel time on each saved route.</li>
        <li>Store every sample by route, weekday and {slotMinutes}-minute slot.</li>
        <li>Fit a straight-line trend per slot over the samples collected so far.</li>
        <li>Project the next trip from that trend, add the usual spread, pick the fastest option.</li>
        <li>Feed the pick to the Car page so charge warnings use the real route.</li>
      </ol>
      <span class="muted note">Samples so far: {formatNumber(samples)}{store.list.data?.provider ? ` · via ${store.list.data.provider}` : ''}</span>
    </section>
  </div>

  <section class="glass heat" aria-labelledby="heat-h">
    <div class="between">
      <h2 id="heat-h">Congestion · {selected?.name ?? 'no route'} · weekday × time slot</h2>
      <span class="mono muted note">darker = slower than free-flow</span>
    </div>
    <div class="scroll">
      <div class="grid-wrap">
        <div class="row" style:--cols={heatCols.length || 12}>
          <span></span>
          {#each heatCols as col, i (col.slot)}
            <span class="mono muted tick">{i % 2 === 0 ? col.label : ''}</span>
          {/each}
        </div>
        {#each heat as r (r.day)}
          <div class="row" style:--cols={heatCols.length || 12}>
            <span class="mono muted dayname">{r.day}</span>
            {#each r.cells as c, i (i)}<span class="cell" style:background={c}></span>{/each}
          </div>
        {/each}
      </div>
    </div>
  </section>

  <section class="glass saved" aria-labelledby="saved-h">
    <div class="between">
      <h2 id="saved-h">Saved routes</h2>
      <span class="mono muted note">{routes.length} saved · sampled every {slotMinutes} min, 05:00–23:00</span>
    </div>
    {#if routes.length === 0}
      <EmptyState quiet title="No routes yet" message="Use Add route above to save the first one." />
    {:else}
      <div class="tiles">
        {#each routes as route (route.id)}
          <div class={['tile', 'route', { on: route.id === store.selectedId }]}>
            <button type="button" class="name" onclick={() => store.select(route.id)}>{route.name}</button>
            <span class="mono muted note">{route.origin.label} → {route.destination.label}</span>
            <div class="figs">
              <div><span class="k">Now</span><span class="mono fig">{formatDuration(route.latest?.durationS)}</span></div>
              <div>
                <span class="k">Delay</span>
                <span class={['mono', 'fig', { late: (route.latest?.delayS ?? 0) > 300 }]}>{formatDuration(route.latest?.delayS)}</span>
              </div>
            </div>
            <span class="muted note">{route.latest ? `sampled ${formatAgo(route.latest.sampledAt)}` : 'not sampled yet'}</span>
            <div class="actions">
              <button type="button" class="btn small" disabled={store.busy} onclick={() => store.toggle(route)}>
                {route.active ? 'Pause' : 'Resume'}
              </button>
              <button type="button" class="btn small" disabled={store.busy} onclick={() => store.sample(route)}>Sample</button>
              <button type="button" class="btn small danger" disabled={store.busy} onclick={() => store.remove(route)}>Delete</button>
            </div>
          </div>
        {/each}
      </div>
    {/if}
  </section>
</div>

<style>
  .view {
    display: flex;
    flex-direction: column;
    gap: 20px;
    min-width: 0;
  }

  h1 {
    margin: 8px 0 0;
    font-size: 56px;
    line-height: 0.95;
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

  .header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 12px;
    border-bottom: 1px solid rgba(16, 16, 20, 0.16);
    padding-bottom: 16px;
  }

  .aside {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .tag {
    display: inline-flex;
    align-items: center;
    padding: 2px 7px;
    font-family: var(--font-mono);
    font-size: 10px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    border: 1px solid currentColor;
    color: var(--accent-ink);
  }

  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 0 16px;
    border: 1px solid rgba(16, 16, 20, 0.4);
    background: transparent;
    color: var(--ink);
    font: inherit;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
  }

  .btn.primary {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--raised);
  }

  .btn.small {
    min-height: 32px;
    padding: 0 12px;
    font-size: 12px;
  }

  .btn.danger {
    color: var(--danger);
    border-color: var(--danger);
  }

  .btn:disabled {
    opacity: 0.5;
    cursor: default;
  }

  .pad {
    padding: 20px;
  }

  .form {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 12px;
  }

  .wide {
    grid-column: 1 / -1;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 12px;
    color: var(--ink-60);
  }

  .field input {
    min-height: 44px;
    padding: 0 12px;
    border: 1px solid rgba(16, 16, 20, 0.2);
    background: var(--raised);
    color: var(--ink);
    font: inherit;
    font-size: 14px;
  }

  .lift {
    position: relative;
    z-index: 10;
  }

  .error {
    margin: 0;
    color: var(--danger);
  }

  .muted {
    color: var(--ink-60);
  }

  .note {
    font-size: 12px;
  }

  .body {
    font-size: 14px;
  }

  .reco {
    padding: 0;
    display: flex;
    flex-wrap: wrap;
  }

  .lead {
    flex: 2 1 420px;
    padding: 22px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .headline {
    font-size: 40px;
    line-height: 1;
  }

  .tiles {
    display: flex;
    flex-wrap: wrap;
    gap: 1px;
    background: rgba(16, 16, 20, 0.1);
    border: 1px solid rgba(255, 255, 255, 0.7);
    outline: 1px solid rgba(16, 16, 20, 0.1);
  }

  .tiles.side {
    flex: 1 1 320px;
    border: 0;
    outline: 0;
    border-left: 1px solid rgba(16, 16, 20, 0.1);
  }

  .tile {
    flex: 1 1 140px;
    min-width: 0;
    padding: 18px 20px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    background: rgba(250, 249, 247, 0.55);
    -webkit-backdrop-filter: blur(24px) saturate(170%);
    backdrop-filter: blur(24px) saturate(170%);
  }

  .big {
    font-size: 28px;
    font-weight: 600;
    letter-spacing: -0.02em;
  }

  .duo {
    display: flex;
    flex-wrap: wrap;
    gap: 18px;
  }

  .chart {
    flex: 3 1 560px;
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .between {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: baseline;
    gap: 8px;
  }

  .legend {
    display: flex;
    gap: 14px;
    flex-wrap: wrap;
  }

  .legend-item {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink-60);
    font-size: 11px;
    cursor: pointer;
  }

  .legend-item.on {
    color: var(--ink);
  }

  .swatch {
    width: 14px;
    height: 2px;
  }

  .chart svg {
    width: 100%;
    height: 220px;
    display: block;
    border-left: 1px solid rgba(16, 16, 20, 0.16);
    border-bottom: 1px solid rgba(16, 16, 20, 0.16);
  }

  .axis {
    display: flex;
    justify-content: space-between;
    font-size: 11px;
  }

  .how {
    flex: 2 1 340px;
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .how ol {
    margin: 0;
    padding-left: 18px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: 13px;
    line-height: 1.5;
  }

  .heat,
  .saved {
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .scroll {
    overflow-x: auto;
  }

  .grid-wrap {
    min-width: 640px;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .row {
    display: grid;
    grid-template-columns: 52px repeat(var(--cols, 12), minmax(0, 1fr));
    gap: 3px;
  }

  .tick {
    font-size: 10px;
    text-align: center;
  }

  .dayname {
    font-size: 11px;
    align-self: center;
  }

  .cell {
    height: 26px;
  }

  .route.on {
    box-shadow: inset 3px 0 0 var(--accent);
  }

  .name {
    padding: 0;
    border: 0;
    background: none;
    text-align: left;
    font: inherit;
    font-size: 15px;
    font-weight: 600;
    color: var(--ink);
    cursor: pointer;
  }

  .figs {
    display: flex;
    gap: 24px;
  }

  .figs > div {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .fig {
    font-size: 18px;
  }

  .fig.late {
    color: var(--danger);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
</style>
