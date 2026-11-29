<script lang="ts">
  import { describe, sky } from './codes';
  import { dayLabel, round } from './format';
  import type { DaySummary } from './types';
  import WeatherIcon from './WeatherIcon.svelte';

  interface Props {
    days: DaySummary[];
  }

  let { days }: Props = $props();
</script>

<section class="tiles" aria-label="Seven days">
  {#each days as day (day.date)}
    {@const label = dayLabel(day.date)}
    <div class="tile">
      <span class="k">{label.weekday} {label.day}</span>
      <WeatherIcon sky={sky(day.code)} label={describe(day.code)} size={28} />
      <span class="mono temps">{round(day.max)}° <span class="muted">{round(day.min)}°</span></span>
      <span class="mono muted rain">rain {day.rainChance}%</span>
    </div>
  {/each}
</section>

<style>
  .tiles {
    display: flex;
    flex-wrap: wrap;
    gap: 1px;
    background: rgba(16, 16, 20, 0.1);
    border: 1px solid rgba(255, 255, 255, 0.7);
    outline: 1px solid rgba(16, 16, 20, 0.1);
  }

  .tile {
    flex: 1 1 130px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
    padding: 18px 20px;
    background: rgba(250, 249, 247, 0.55);
    -webkit-backdrop-filter: blur(24px) saturate(170%);
    backdrop-filter: blur(24px) saturate(170%);
  }

  .temps {
    font-size: 15px;
  }

  .rain {
    font-size: 11px;
  }

  .muted {
    color: var(--ink-60);
  }
</style>
