<script lang="ts">
  import { Badge, Button, EmptyState, Eyebrow, Panel, Stat, StatusDot, Table } from '@dashboard/ui';
  import { untrack } from 'svelte';
  import { CAR_HISTORY_HOURS, CAR_REFRESH_MS, CAR_TRIPS_PAGE_SIZE } from '../constants';
  import { formatAgo, formatDateTime, formatDuration, formatNumber } from '../shared/format';
  import LoadState from '../shared/LoadState.svelte';
  import PageHeader from '../shared/PageHeader.svelte';
  import Sparkline from '../shared/Sparkline.svelte';
  import { CarStore } from './car.svelte';
  import type { CarApi, Trip } from './types';

  interface Props {
    api: CarApi;
    index: number;
  }

  let { api, index }: Props = $props();

  const store = new CarStore(untrack(() => api));
  const vehicle = $derived(store.vehicle);
  const battery = $derived((store.history.data ?? []).map((p) => p.batteryPercent));
  const tripsPage = $derived(store.trips.data);
  const pages = $derived(Math.max(1, Math.ceil((tripsPage?.total ?? 0) / CAR_TRIPS_PAGE_SIZE)));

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

  function mapLink(lat: number, lon: number): string {
    return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`;
  }

  $effect(() => {
    void store.refresh();
    const timer = setInterval(() => void store.vehicles.refresh(), CAR_REFRESH_MS);
    return () => {
      clearInterval(timer);
      store.stop();
    };
  });
</script>

<div class="view">
  <PageHeader {index} eyebrow="Polestar · aximote" title="The" accent="car">
    {#snippet aside()}
      {#if vehicle}
        <span>updated {formatAgo(vehicle.capturedAt)}</span>
        <StatusDot status={vehicle.exporterUp ? 'ok' : 'down'} label={vehicle.exporterUp ? 'live' : 'stale'} />
      {/if}
    {/snippet}
  </PageHeader>

  <LoadState state={store.vehicles} what="the car" onretry={() => store.refresh()}>
    {#if !vehicle}
      <Panel>
        <EmptyState label="No vehicles" title="No car is reporting" message="The aximote exporter has no vehicles yet." />
      </Panel>
    {:else}
      {#if (store.vehicles.data?.length ?? 0) > 1}
        <div class="pick">
          {#each store.vehicles.data ?? [] as v (v.vehicleId)}
            <Button
              size="sm"
              variant={v.vehicleId === vehicle.vehicleId ? 'primary' : 'ghost'}
              onclick={() => store.select(v.vehicleId)}
            >
              {v.name || v.model}
            </Button>
          {/each}
        </div>
      {/if}

      <div class="top">
        <Panel class="battery">
          <Eyebrow>{vehicle.make} {vehicle.model}</Eyebrow>
          <div class="charge">
            <span class="percent">{formatNumber(vehicle.batteryPercent)}<small>%</small></span>
            <div class="badges">
              {#if vehicle.charging}<Badge tone="accent">Charging</Badge>{/if}
              {#if vehicle.onTrip}<Badge tone="ink">On a trip</Badge>{/if}
              {#if !vehicle.charging && !vehicle.onTrip}<Badge>Parked</Badge>{/if}
            </div>
          </div>
          <div class="bar" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow={vehicle.batteryPercent} aria-label="Battery">
            <span style:width={`${Math.min(100, Math.max(0, vehicle.batteryPercent))}%`}></span>
          </div>
          <div class="stats">
            <Stat label="Range" value={formatNumber(vehicle.rangeKm)} unit="km" />
            <Stat label="Odometer" value={formatNumber(vehicle.odometerKm)} unit="km" />
            <Stat label="Outside" value={formatNumber(vehicle.outsideTemperatureC, 1)} unit="°C" />
            <Stat label="Speed" value={formatNumber(vehicle.speedKmh)} unit="km/h" />
          </div>
        </Panel>

        <Panel>
          <Eyebrow>Battery · last {CAR_HISTORY_HOURS} h</Eyebrow>
          {#if battery.length > 1}
            <Sparkline values={battery} min={0} max={100} label="Battery percent over the last day" />
          {:else}
            <p class="muted">No history yet.</p>
          {/if}
          <div class="where">
            <span class="label">Last seen</span>
            <a href={mapLink(vehicle.latitude, vehicle.longitude)} target="_blank" rel="noreferrer">
              {formatNumber(vehicle.latitude, 4)}, {formatNumber(vehicle.longitude, 4)}
            </a>
          </div>
        </Panel>
      </div>

      <Panel>
        <div class="trips-head">
          <Eyebrow>Trips</Eyebrow>
          {#if tripsPage}
            <span class="muted">
              {formatNumber(tripsPage.totalDistanceKm, 1)} km · {formatNumber(tripsPage.totalEnergyKwh, 1)} kWh
            </span>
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
          {#snippet empty()}No trips recorded yet.{/snippet}
        </Table>
        {#if pages > 1}
          <div class="pager">
            <Button size="sm" disabled={store.page <= 1} onclick={() => store.goToPage(store.page - 1)}>Previous</Button>
            <span class="muted">Page {store.page} of {pages}</span>
            <Button size="sm" disabled={store.page >= pages} onclick={() => store.goToPage(store.page + 1)}>Next</Button>
          </div>
        {/if}
      </Panel>
    {/if}
  </LoadState>
</div>

<style>
  .view {
    display: grid;
    gap: var(--space-gap);
    min-width: 0;
  }

  .pick,
  .badges,
  .pager {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .pager {
    justify-content: flex-end;
    margin-top: 12px;
  }

  .top {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: var(--space-gap);
  }

  .charge {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin: 12px 0;
  }

  .percent {
    font-family: var(--font-display);
    font-size: var(--size-hero);
    letter-spacing: var(--tracking-display);
  }

  .percent small {
    font-size: var(--size-title);
    color: var(--ink-60);
  }

  .bar {
    height: 10px;
    background: var(--ink-05);
    border: 1px solid var(--line);
  }

  .bar span {
    display: block;
    height: 100%;
    background: var(--accent);
  }

  .stats {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
    margin-top: 16px;
  }

  .where {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    margin-top: 16px;
    padding-top: 12px;
    border-top: 1px solid var(--line-soft);
  }

  .trips-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    margin-bottom: 12px;
  }

  .label {
    font-family: var(--font-mono);
    font-size: var(--size-label);
    letter-spacing: var(--tracking-label);
    text-transform: uppercase;
    color: var(--ink-60);
  }

  .muted {
    color: var(--ink-60);
    font-size: var(--size-small);
  }

  .num {
    text-align: right;
    font-family: var(--font-mono);
  }

  @media (max-width: 900px) {
    .top {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
