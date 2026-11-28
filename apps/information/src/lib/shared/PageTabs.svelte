<script lang="ts">
  import type { PageRouter } from './router.svelte';
  import type { PageDef } from './types';

  interface Props {
    router: PageRouter;
    pages: PageDef[];
  }

  let { router, pages }: Props = $props();
</script>

<nav class="tabs" aria-label="Pages">
  {#each pages as page (page.id)}
    <a
      href={router.href(page.id)}
      class={['tab', { active: router.current === page.id }]}
      aria-current={router.current === page.id ? 'page' : undefined}
      onclick={(event) => {
        event.preventDefault();
        router.go(page.id);
      }}
    >
      <span class="index">{String(page.index).padStart(2, '0')}</span>
      {page.title}
    </a>
  {/each}
</nav>

<style>
  .tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 2px;
    border-bottom: 1px solid var(--line);
  }

  .tab {
    display: inline-flex;
    align-items: baseline;
    gap: 8px;
    min-height: var(--target-min);
    padding: 10px 14px;
    color: var(--ink-60);
    text-decoration: none;
    font-family: var(--font-body);
    font-size: var(--size-body);
    border-bottom: 2px solid transparent;
    margin-bottom: -1px;
  }

  .tab:hover {
    color: var(--ink);
  }

  .tab.active {
    color: var(--ink);
    border-bottom-color: var(--accent);
  }

  .index {
    font-family: var(--font-mono);
    font-size: var(--size-label);
    letter-spacing: var(--tracking-label);
    color: var(--ink-40);
  }
</style>
