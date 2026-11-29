<script lang="ts">
  import { Button, EmptyState } from '@dashboard/ui';
  import { untrack } from 'svelte';
  import type { CarApi, Vehicle } from '../car/types';
  import { Clock } from './clock.svelte';
  import { ForecastStore } from './forecast.svelte';
  import ForecastStrip from './ForecastStrip.svelte';
  import { days, timeIn } from './format';
  import NowCard from './NowCard.svelte';
  import RadarPanel from './RadarPanel.svelte';
  import TimeZones from './TimeZones.svelte';
  import type { ForecastLoader, Place } from './types';
  import { FORECAST_REFRESH_MS, HOME_TIMEZONE } from '../constants';
  import { Zones } from './zones.svelte';

  interface Props {
    load: ForecastLoader;
    carApi?: CarApi;
    place: Place;
    index?: number;
    refreshMs?: number;
  }

  let { load, carApi, place, index = 2, refreshMs = FORECAST_REFRESH_MS }: Props = $props();

  const store = new ForecastStore(
    untrack(() => load),
    untrack(() => place)
  );
  const clock = new Clock();
  let vehicle = $state<Vehicle | null>(null);
  const zones = new Zones();

  const forecast = $derived(store.data);
  const home = $derived(forecast?.timezone ?? HOME_TIMEZONE);

  $effect(() => clock.start());

  $effect(() => {
    const controller = new AbortController();
    const api = untrack(() => carApi);
    const pull = () =>
      api?.vehicles(controller.signal).then(
        (list) => (vehicle = list[0] ?? null),
        () => {}
      );
    void pull();
    const timer = setInterval(() => void pull(), refreshMs);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  });

  $effect(() => {
    void store.refresh();
    const timer = setInterval(() => void store.refresh(), refreshMs);
    return () => {
      clearInterval(timer);
      store.stop();
    };
  });
</script>

<div class="view">
  <header class="header">
    <div>
      <div class="k">{String(index).padStart(2, '0')} / {place.name} · Open-Meteo · RainViewer</div>
      <h1 class="serif">Sky &amp; <i>time</i></h1>
    </div>
    {#if forecast}
      <span class="mono refreshed">forecast refreshed {timeIn(forecast.fetchedAt, home)}</span>
    {/if}
  </header>

  {#if forecast}
    <div class="top">
      <NowCard {forecast} {place} {vehicle} />
      <RadarPanel {place} />
    </div>
    <ForecastStrip days={days(forecast)} />
  {:else if store.status === 'error'}
    <section class="glass state">
      <EmptyState
        label={store.error?.code}
        title="Could not load the forecast"
        message={store.error?.message}
      >
        {#snippet action()}
          <Button onclick={() => store.refresh()}>Try again</Button>
        {/snippet}
      </EmptyState>
    </section>
  {:else}
    <section class="glass state">
      <EmptyState label="Loading" title="Fetching the forecast" />
    </section>
  {/if}

  <TimeZones {zones} now={clock.now} {home} />
</div>

<style>
  .view {
    display: flex;
    flex-direction: column;
    gap: 20px;
    min-width: 0;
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

  h1 {
    margin: 8px 0 0;
    font-size: 56px;
    line-height: 0.95;
  }

  h1 :global(i) {
    color: var(--accent-ink);
  }

  .refreshed {
    font-size: 12px;
    color: var(--ink-60);
  }

  .top {
    display: flex;
    flex-wrap: wrap;
    gap: 18px;
  }

  .state {
    padding: 20px;
  }
</style>
