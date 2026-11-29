<script lang="ts">
  import { offsetLabel, zoneTime } from './time';
  import type { Zones } from './zones.svelte';

  interface Props {
    zones: Zones;
    now: number;
    home: string;
  }

  let { zones, now, home }: Props = $props();

  let picked = $state('');

  const homeOffset = $derived(zoneTime(now, home).offsetMinutes);
  const rows = $derived(
    zones.list.map((zone) => {
      const t = zoneTime(now, zone.id);
      const working = t.minutes >= 9 * 60 && t.minutes < 17 * 60;
      return {
        ...zone,
        ...t,
        diff: offsetLabel(t.offsetMinutes - homeOffset),
        working,
        position: (t.minutes / 1440) * 100
      };
    })
  );

  $effect(() => {
    if (!zones.available.some((zone) => zone.id === picked)) picked = zones.available[0]?.id ?? '';
  });

  function add(event: SubmitEvent) {
    event.preventDefault();
    if (picked) zones.add(picked);
  }
</script>

<section class="glass panel" aria-labelledby="tz-h">
  <div class="head">
    <h2 id="tz-h">Time zones</h2>
    {#if zones.available.length > 0}
      <form class="add" onsubmit={add}>
        <label class="k pick">
          Add
          <select bind:value={picked} aria-label="Time zone to add">
            {#each zones.available as zone (zone.id)}
              <option value={zone.id}>{zone.label}</option>
            {/each}
          </select>
        </label>
        <button type="submit" class="primary">Add zone</button>
      </form>
    {/if}
  </div>

  <div class="tiles">
    {#each rows as row (row.id)}
      <div class="tile">
        <div class="top">
          <span class="k">{row.label}</span>
          <button
            class="remove"
            type="button"
            aria-label={`Remove ${row.label}`}
            onclick={() => zones.remove(row.id)}>×</button
          >
        </div>
        <span class="time">{row.time}</span>
        <span class="mono muted day">{row.date} · {row.diff}</span>
        <div class="bar" aria-hidden="true">
          <span class="hours"></span>
          <span class={['mark', { off: !row.working }]} style:left={`${row.position}%`}></span>
        </div>
        <span class="muted work">{row.working ? 'Working hours' : 'Outside 9–5'}</span>
      </div>
    {/each}
  </div>
</section>

<style>
  .panel {
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
  }

  h2 {
    margin: 0;
    font-family: var(--font-body);
    font-size: 17px;
    font-weight: 600;
    letter-spacing: 0;
  }

  .add {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }

  .pick {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  select {
    min-height: 44px;
    padding: 0 12px;
    border: 1px solid rgba(16, 16, 20, 0.2);
    background: var(--raised);
    color: var(--ink);
    font: inherit;
    font-size: 14px;
    text-transform: none;
    letter-spacing: 0;
  }

  .primary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 0 16px;
    border: 1px solid var(--ink);
    background: var(--ink);
    color: var(--raised);
    font: inherit;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
  }

  .tiles {
    display: flex;
    flex-wrap: wrap;
    gap: 1px;
    background: rgba(16, 16, 20, 0.1);
    border: 1px solid rgba(255, 255, 255, 0.7);
    outline: 1px solid rgba(16, 16, 20, 0.1);
  }

  .tile {
    flex: 1 1 200px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 18px 20px;
    background: rgba(250, 249, 247, 0.55);
    -webkit-backdrop-filter: blur(24px) saturate(170%);
    backdrop-filter: blur(24px) saturate(170%);
  }

  .top {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .remove {
    width: 28px;
    height: 28px;
    border: 0;
    background: transparent;
    color: rgba(16, 16, 20, 0.5);
    cursor: pointer;
  }

  .time {
    font-family: var(--font-mono);
    font-size: 34px;
    font-weight: 600;
    letter-spacing: -0.02em;
  }

  .day {
    font-size: 12px;
  }

  .muted {
    color: var(--ink-60);
  }

  .bar {
    height: 4px;
    background: rgba(16, 16, 20, 0.08);
    position: relative;
  }

  .hours {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 37.5%;
    width: 33.3%;
    background: rgba(16, 16, 20, 0.12);
  }

  .mark {
    position: absolute;
    top: -3px;
    width: 2px;
    height: 10px;
    background: var(--accent);
  }

  .mark.off {
    background: var(--ink);
  }

  .work {
    font-size: 11px;
  }
</style>
