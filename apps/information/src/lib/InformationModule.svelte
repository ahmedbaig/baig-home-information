<script lang="ts">
  import { createApiClient, type ModuleContext } from '@dashboard/sdk';
  import { onMount, untrack } from 'svelte';
  import BulletinView from './bulletin/BulletinView.svelte';
  import { bulletinApi } from './bulletin/api';
  import CarView from './car/CarView.svelte';
  import { carApi } from './car/api';
  import { PAGES, ROLE_ADMIN, home, moduleInfo } from './constants';
  import PageTabs from './shared/PageTabs.svelte';
  import { PageRouter } from './shared/router.svelte';
  import RoutesView from './traffic/RoutesView.svelte';
  import { trafficApi } from './traffic/api';
  import WeatherView from './weather/WeatherView.svelte';
  import { forecastLoader } from './weather/api';

  let { ctx }: { ctx: ModuleContext } = $props();

  const client = createApiClient({ baseUrl: untrack(() => ctx.apiBase) });
  const router = new PageRouter(moduleInfo.id, PAGES, (path) => ctx.navigate(path));
  const index = $derived(router.page?.index ?? 0);
  const isAdmin = $derived(ctx.user.roles.includes(ROLE_ADMIN));

  const forecast = forecastLoader(client);
  const car = carApi(client);
  const traffic = trafficApi(client);
  const bulletin = bulletinApi(client);

  onMount(() => router.start());
</script>

<div class="module">
  {#if !ctx.embedded}
    <PageTabs {router} pages={PAGES} />
  {/if}
  {#if router.current === 'weather'}
    <WeatherView load={forecast} carApi={car} place={home} {index} />
  {:else if router.current === 'car'}
    <CarView api={car} routesApi={traffic} {forecast} {index} navigate={(id) => router.go(id)} />
  {:else if router.current === 'routes'}
    <RoutesView api={traffic} carApi={car} {index} />
  {:else if router.current === 'bulletin'}
    <BulletinView api={bulletin} {index} {isAdmin} />
  {/if}
</div>

<style>
  .module {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-gap);
    min-width: 0;
  }
</style>
