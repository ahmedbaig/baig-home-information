<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    title: string;
    message?: string;
    label?: string;
    action?: Snippet;
    quiet?: boolean;
  }

  let { title, message, label, action, quiet = false }: Props = $props();
</script>

<div class="empty" class:quiet>
  {#if label}<p class="label">{label}</p>{/if}
  <p class="title">{title}</p>
  {#if message}<p class="message">{message}</p>{/if}
  {#if action}<div class="action">{@render action()}</div>{/if}
</div>

<style>
  .empty {
    display: grid;
    justify-items: start;
    gap: 6px;
    padding: 40px 24px;
  }

  .quiet {
    justify-items: center;
    text-align: center;
    padding: 28px 16px;
    gap: 4px;
  }

  .quiet .title {
    font-family: var(--font-mono);
    font-size: var(--size-label);
    font-weight: 400;
    letter-spacing: var(--tracking-label);
    text-transform: uppercase;
    color: var(--ink-60);
  }

  .quiet .message {
    font-size: 13px;
  }

  .label {
    margin: 0 0 6px;
    font-family: var(--font-mono);
    font-size: var(--size-label);
    letter-spacing: var(--tracking-label);
    text-transform: uppercase;
    color: var(--ink-60);
  }

  .title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 22px;
    font-weight: 700;
    letter-spacing: var(--tracking-display);
  }

  .message {
    margin: 0;
    max-width: 52ch;
    color: var(--ink-60);
  }

  .action {
    margin-top: 14px;
  }
</style>
