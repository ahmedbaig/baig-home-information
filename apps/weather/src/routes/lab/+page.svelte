<script lang="ts">
  import { home } from '#lib/constants.ts';
  import { sampleLoader } from '#lib/weather/sample.ts';
  import WeatherView from '#lib/weather/WeatherView.svelte';
  import { ParticleField, dissolve } from '@dashboard/ui';
</script>

<svelte:head><title>Weather lab</title></svelte:head>

<ParticleField fixed density={0.7} />

<main class="lab" in:dissolve>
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
