<script lang="ts">
  import { Badge, Button, EmptyState, Eyebrow, Input, Panel, Stat, Toggle } from '@dashboard/ui';
  import { untrack } from 'svelte';
  import { ROUTES_REFRESH_MS, WEEKDAYS } from '../constants';
  import { formatAgo, formatDuration } from '../shared/format';
  import LoadState from '../shared/LoadState.svelte';
  import PageHeader from '../shared/PageHeader.svelte';
  import { emptyForm, TrafficStore } from './traffic.svelte';
  import type { TrafficApi } from './types';

  interface Props {
    api: TrafficApi;
    index: number;
  }

  let { api, index }: Props = $props();

  const store = new TrafficStore(untrack(() => api));
  let form = $state(emptyForm());
  let adding = $state(false);

  const trend = $derived(store.trend.data);
  const slots = $derived((trend?.slots ?? []).filter((s) => s.samples > 0));
  const peak = $derived(Math.max(1, ...slots.map((s) => s.maxS)));

  async function save(event: SubmitEvent) {
    event.preventDefault();
    if (await store.create(form)) {
      form = emptyForm();
      adding = false;
    }
  }

  $effect(() => {
    void store.refresh();
    const timer = setInterval(() => void store.list.refresh(), ROUTES_REFRESH_MS);
    return () => {
      clearInterval(timer);
      store.stop();
    };
  });
</script>

<div class="view">
  <PageHeader {index} eyebrow="Traffic sampling · per slot trend" title="Daily" accent="routes">
    {#snippet aside()}
      {#if store.list.data?.provider}<span>via {store.list.data.provider}</span>{/if}
      <Button size="sm" variant="primary" onclick={() => (adding = !adding)}>
        {adding ? 'Cancel' : 'Add route'}
      </Button>
    {/snippet}
  </PageHeader>

  {#if store.error}
    <Panel><p class="error">{store.error.message}</p></Panel>
  {/if}

  {#if adding}
    <Panel>
      <form class="form" onsubmit={save}>
        <Input label="Name" bind:value={form.name} placeholder="Home to office" />
        <Input label="From" bind:value={form.originLabel} placeholder="Home" />
        <Input label="From lat, lon" bind:value={form.originCoords} placeholder="-33.87, 151.21" />
        <Input label="To" bind:value={form.destinationLabel} placeholder="Office" />
        <Input label="To lat, lon" bind:value={form.destinationCoords} placeholder="-33.80, 151.18" />
        {#if store.formError}<p class="error wide">{store.formError}</p>{/if}
        <div class="wide actions">
          <Button type="submit" variant="primary" disabled={store.busy}>Save route</Button>
        </div>
      </form>
    </Panel>
  {/if}

  <LoadState state={store.list} what="your routes" onretry={() => store.refresh()}>
    {#if store.routes.length === 0}
      <Panel>
        <EmptyState label="No routes" title="Save a route to start sampling" message="Traffic is sampled every 15 minutes between 05:00 and 23:00." />
      </Panel>
    {:else}
      <div class="layout">
        <div class="list">
          {#each store.routes as route (route.id)}
            <Panel class={['route', { selected: route.id === store.selectedId }]}>
              <button class="pick" onclick={() => store.select(route.id)}>
                <span class="name">{route.name}</span>
                <span class="muted">{route.origin.label} → {route.destination.label}</span>
              </button>
              <div class="figures">
                <Stat label="Now" value={formatDuration(route.latest?.durationS)} />
                <Stat
                  label="Delay"
                  value={formatDuration(route.latest?.delayS)}
                  tone={(route.latest?.delayS ?? 0) > 300 ? 'danger' : 'ink'}
                />
              </div>
              <div class="row">
                <span class="muted">{route.latest ? `sampled ${formatAgo(route.latest.sampledAt)}` : 'not sampled yet'}</span>
                <div class="row">
                  <Toggle label="Sampling" hideLabel checked={route.active} onchange={() => store.toggle(route)} />
                  <Button size="sm" disabled={store.busy} onclick={() => store.sample(route)}>Sample</Button>
                  <Button size="sm" variant="danger" disabled={store.busy} onclick={() => store.remove(route)}>Delete</Button>
                </div>
              </div>
            </Panel>
          {/each}
        </div>

        <Panel>
          <div class="trend-head">
            <Eyebrow>{store.selected?.name ?? 'Trend'}</Eyebrow>
            <div class="days">
              <Button size="sm" variant={store.weekday === null ? 'primary' : 'ghost'} onclick={() => store.setWeekday(null)}>All</Button>
              {#each WEEKDAYS as day, i (day)}
                <Button size="sm" variant={store.weekday === i ? 'primary' : 'ghost'} onclick={() => store.setWeekday(i)}>{day}</Button>
              {/each}
            </div>
          </div>
          {#if trend?.best}
            <p class="best">
              Best slot <Badge tone="accent">{trend.best.label}</Badge>
              about {formatDuration(trend.best.predictedS)}
            </p>
          {/if}
          {#if slots.length === 0}
            <p class="muted">No samples for this day yet.</p>
          {:else}
            <div class="bars" role="list">
              {#each slots as slot (slot.slot)}
                <div class="slot" role="listitem" title={`${slot.label}: avg ${formatDuration(slot.averageS)}, ${slot.samples} samples`}>
                  <span
                    class={['fill', { best: slot.slot === trend?.best?.slot }]}
                    style:height={`${(slot.averageS / peak) * 100}%`}
                  ></span>
                  <span class="tick">{slot.label}</span>
                </div>
              {/each}
            </div>
          {/if}
        </Panel>
      </div>
    {/if}
  </LoadState>
</div>

<style>
  .view {
    display: grid;
    gap: var(--space-gap);
    min-width: 0;
  }

  .form {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 12px;
  }

  .wide {
    grid-column: 1 / -1;
  }

  .actions,
  .row,
  .days {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .row {
    justify-content: space-between;
  }

  .layout {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: var(--space-gap);
    align-items: start;
  }

  .list {
    display: grid;
    gap: var(--space-gap);
  }

  :global(.route.selected) {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }

  .pick {
    display: grid;
    gap: 4px;
    width: 100%;
    padding: 0;
    text-align: left;
    background: none;
    border: 0;
    cursor: pointer;
    color: inherit;
  }

  .name {
    font-family: var(--font-display);
    font-size: var(--size-title);
  }

  .figures {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin: 12px 0;
  }

  .trend-head {
    display: grid;
    gap: 8px;
  }

  .best {
    margin: 12px 0;
  }

  .bars {
    display: flex;
    align-items: flex-end;
    gap: 3px;
    height: 220px;
    padding-bottom: 22px;
    overflow-x: auto;
  }

  .slot {
    position: relative;
    display: flex;
    align-items: flex-end;
    flex: 1 0 14px;
    height: 100%;
  }

  .fill {
    width: 100%;
    background: var(--ink-20);
  }

  .fill.best {
    background: var(--accent);
  }

  .tick {
    position: absolute;
    bottom: -20px;
    left: 0;
    font-family: var(--font-mono);
    font-size: 9px;
    color: var(--ink-40);
    writing-mode: vertical-rl;
    transform: rotate(180deg);
    display: none;
  }

  .slot:nth-child(4n + 1) .tick {
    display: block;
  }

  .muted {
    color: var(--ink-60);
    font-size: var(--size-small);
  }

  .error {
    color: var(--danger);
  }

  @media (max-width: 900px) {
    .layout {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
