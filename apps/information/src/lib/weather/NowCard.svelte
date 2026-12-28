<script lang="ts">
  import { describe, sky } from './codes';
  import { COLD_LOW_C } from '../constants';
  import type { Vehicle } from '../car/types';
  import { clock, direction, round } from './format';
  import HourlyStrip from './HourlyStrip.svelte';
  import type { Forecast, Place } from './types';
  import WeatherIcon from './WeatherIcon.svelte';

  interface Props {
    forecast: Forecast;
    place: Place;
    vehicle?: Vehicle | null;
  }

  let { forecast, place, vehicle = null }: Props = $props();

  const now = $derived(forecast.current);
  const today = $derived({
    rain: forecast.daily.precipitation_sum[0] ?? 0,
    rainChance: forecast.daily.precipitation_probability_max[0] ?? 0,
    sunrise: forecast.daily.sunrise[0],
    sunset: forecast.daily.sunset[0]
  });
  const tomorrowLow = $derived(forecast.daily.temperature_2m_min[1] ?? now.temperature_2m);
  const rangeLoss = $derived(Math.max(0, Math.round((20 - tomorrowLow) * 1.2)));
  const hourly = $derived(forecast.hourly);
  const air = $derived(forecast.airQuality);
  const airLabel = (aqi: number) =>
    aqi <= 50 ? 'good' : aqi <= 100 ? 'moderate' : aqi <= 150 ? 'sensitive' : 'poor';
  const carRange = $derived(vehicle ? Math.round(vehicle.rangeKm * (1 - rangeLoss / 100)) : 0);
</script>

<section class="glass now" aria-labelledby="now-h">
  <h2 id="now-h" class="k">Now · {place.name}</h2>
  <div class="hero">
    <span class="serif temp">{round(now.temperature_2m)}°</span>
    <div class="condition">
      <span class="label">
        <WeatherIcon sky={sky(now.weather_code)} size={20} />
        {describe(now.weather_code)}
      </span>
      <span class="sub">
        feels like {round(now.apparent_temperature)}° · humidity {now.relative_humidity_2m}%
      </span>
    </div>
  </div>
  <div class="tiles">
    <div class="tile">
      <span class="k">Wind</span>
      <span class="mono val">{round(now.wind_speed_10m)} km/h {direction(now.wind_direction_10m)}</span>
    </div>
    <div class="tile">
      <span class="k">Rain</span>
      <span class="mono val">{today.rain.toFixed(1)} mm · {today.rainChance}%</span>
    </div>
    <div class="tile">
      <span class="k">UV</span>
      <span class="mono val">{now.uv_index.toFixed(1)}</span>
    </div>
    {#if air}
      <div class="tile">
        <span class="k">Air</span>
        <span class="mono val">AQI&nbsp;{round(air.us_aqi)} {airLabel(air.us_aqi)}</span>
      </div>
    {/if}
    <div class="tile">
      <span class="k">Sun</span>
      <span class="mono val">
        {today.sunrise ? clock(today.sunrise) : '—'}–{today.sunset ? clock(today.sunset) : '—'}
      </span>
    </div>
  </div>
  {#if hourly && hourly.time.length > 1}
    <HourlyStrip time={hourly.time} temps={hourly.temperature_2m} rain={hourly.precipitation_probability} />
  {/if}
  {#if vehicle}
    <div class="note">
      <span>
        Car: tomorrow's low of {round(tomorrowLow)}°
        {#if tomorrowLow <= COLD_LOW_C}is cold, so expect range to drop by about {rangeLoss}%{:else if rangeLoss > 0}trims range by about {rangeLoss}%{:else}leaves range unaffected{/if}.
        {round(vehicle.batteryPercent)}% charge is about {carRange} km{vehicle.charging ? ' and still charging' : ''}.
      </span>
    </div>
  {/if}
</section>

<style>
  .now {
    flex: 1 1 320px;
    padding: 22px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  h2 {
    margin: 0;
    font-family: var(--font-mono);
    line-height: 1.5;
  }

  .hero {
    display: flex;
    align-items: flex-end;
    gap: 16px;
  }

  .temp {
    font-size: 96px;
    line-height: 0.85;
  }

  .condition {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding-bottom: 6px;
  }

  .label {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 18px;
    font-weight: 600;
  }

  .sub {
    font-size: 13px;
    color: var(--ink-60);
  }

  .tiles {
    display: flex;
    flex-wrap: wrap;
    gap: 1px;
    margin-top: 4px;
    background: rgba(16, 16, 20, 0.1);
    border: 1px solid rgba(255, 255, 255, 0.7);
    outline: 1px solid rgba(16, 16, 20, 0.1);
  }

  .tile {
    flex: 1 1 100px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px 14px;
    background: rgba(250, 249, 247, 0.55);
    -webkit-backdrop-filter: blur(24px) saturate(170%);
    backdrop-filter: blur(24px) saturate(170%);
  }

  .val {
    font-size: 16px;
  }

  .note {
    display: flex;
    gap: 10px;
    padding: 12px;
    background: rgba(45, 129, 255, 0.08);
    border-left: 3px solid var(--accent);
    font-size: 13px;
  }
</style>
