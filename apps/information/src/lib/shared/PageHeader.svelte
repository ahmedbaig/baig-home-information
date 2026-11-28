<script lang="ts">
  import { Eyebrow } from '@dashboard/ui';
  import type { Snippet } from 'svelte';

  interface Props {
    index: number;
    eyebrow: string;
    title: string;
    accent?: string;
    aside?: Snippet;
  }

  let { index, eyebrow, title, accent, aside }: Props = $props();
</script>

<header class="header">
  <div>
    <Eyebrow {index}>{eyebrow}</Eyebrow>
    <h1 class="title">{title}{#if accent}&nbsp;<em>{accent}</em>{/if}</h1>
  </div>
  {#if aside}
    <div class="aside">{@render aside()}</div>
  {/if}
</header>

<style>
  .header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 12px;
    padding-bottom: 16px;
    border-bottom: 1px solid var(--line);
  }

  .title {
    margin-top: 8px;
    font-size: var(--size-hero);
  }

  .aside {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    font-family: var(--font-mono);
    font-size: var(--size-small);
    color: var(--ink-60);
  }
</style>
