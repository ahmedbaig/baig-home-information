<script lang="ts">
  import { clock, round } from './format';

  interface Props {
    time: string[];
    temps: number[];
    rain: number[];
  }

  let { time, temps, rain }: Props = $props();

  const W = 240;
  const H = 44;
  const lo = $derived(Math.min(...temps));
  const hi = $derived(Math.max(...temps));
  const x = (i: number) => (i / Math.max(1, temps.length - 1)) * W;
  const y = (t: number) => H - 6 - ((t - lo) / Math.max(1, hi - lo)) * (H - 14);
  const line = $derived(temps.map((t, i) => `${x(i).toFixed(1)},${y(t).toFixed(1)}`).join(' '));
  const marks = $derived([0, 6, 12, 18, temps.length - 1].filter((i, n, a) => a.indexOf(i) === n));
</script>

<div class="hourly" aria-label="Next 24 hours">
  <div class="between">
    <span class="k">Next 24 h</span>
    <span class="mono small">{round(lo)}° – {round(hi)}°</span>
  </div>
  <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Temperature and rain chance by hour">
    {#each rain as r, i (i)}
      <rect x={x(i) - 3.5} y={H - (r / 100) * (H - 4)} width="7" height={(r / 100) * (H - 4)} fill="rgba(45,129,255,0.25)" />
    {/each}
    <polyline points={line} fill="none" stroke="#101014" stroke-width="1.6" vector-effect="non-scaling-stroke" />
  </svg>
  <div class="marks">
    {#each marks as i (i)}
      <span class="mono small"><b>{round(temps[i] ?? 0)}°</b> {clock(time[i] ?? '')}</span>
    {/each}
  </div>
</div>

<style>
  .hourly {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .between {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }

  svg {
    width: 100%;
    height: 56px;
    display: block;
    background: rgba(16, 16, 20, 0.03);
  }

  .marks {
    display: flex;
    justify-content: space-between;
  }

  .small {
    font-size: 11px;
    color: var(--ink-60);
  }

  b {
    color: var(--ink);
    font-weight: 600;
  }
</style>
