<script lang="ts">
  import { Button, EmptyState, Panel } from '@dashboard/ui';
  import type { Snippet } from 'svelte';
  import type { LoadView } from './types';

  interface Props {
    state: LoadView;
    what: string;
    onretry?: () => void;
    children: Snippet;
  }

  let { state, what, onretry, children }: Props = $props();
</script>

{#if state.status === 'ready'}
  {@render children()}
{:else if state.status === 'error'}
  <Panel>
    <EmptyState
      label={state.error?.code}
      title={`Could not load ${what}`}
      message={state.error?.message}
    >
      {#snippet action()}
        {#if onretry}<Button onclick={onretry}>Try again</Button>{/if}
      {/snippet}
    </EmptyState>
  </Panel>
{:else}
  <Panel>
    <EmptyState label="Loading" title={`Fetching ${what}`} />
  </Panel>
{/if}
