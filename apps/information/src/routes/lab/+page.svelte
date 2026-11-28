<script lang="ts">
  import { home } from '#lib/constants.ts';
  import { sampleLoader } from '#lib/weather/sample.ts';
  import WeatherView from '#lib/weather/WeatherView.svelte';
  import { enter } from '@dashboard/ui';
</script>

<svelte:head><title>Weather lab</title></svelte:head>

<main class="lab" in:enter>
  <WeatherView load={sampleLoader} place={home} />
</main>

<style>
  .lab {
    position: relative;
    max-width: 1280px;
    margin: 0 auto;
    padding: 32px var(--space-gutter) 64px;
  }
</style>
