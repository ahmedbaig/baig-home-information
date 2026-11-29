<script lang="ts">
  import { untrack } from 'svelte';
  import { PLACE_DEBOUNCE_MS, PLACE_MIN_CHARS } from '../constants';
  import { parseCoords } from './traffic.svelte';
  import type { Place, TrafficApi } from './types';

  interface Props {
    api: TrafficApi;
    label: string;
    value: Place | null;
    near: Place;
    placeholder?: string;
  }

  let { api, label, value = $bindable(), near, placeholder = 'Search an address or place' }: Props = $props();

  let text = $state(untrack(() => value?.label ?? ''));
  let options = $state<Place[]>([]);
  let open = $state(false);
  let busy = $state(false);
  let missed = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let controller: AbortController | undefined;

  $effect(() => {
    if (value && value.label !== untrack(() => text)) text = value.label;
    if (!value && untrack(() => text) !== '' && untrack(() => !open)) text = '';
  });

  function edit() {
    clearTimeout(timer);
    controller?.abort();
    missed = false;
    const coords = parseCoords(text);
    if (coords) {
      value = coords;
      options = [];
      return;
    }
    value = null;
    if (text.trim().length < PLACE_MIN_CHARS) {
      options = [];
      return;
    }
    timer = setTimeout(search, PLACE_DEBOUNCE_MS);
  }

  async function search() {
    controller = new AbortController();
    const signal = controller.signal;
    busy = true;
    try {
      options = await api.search(text.trim(), near, signal);
      missed = options.length === 0;
      open = true;
    } catch {
      if (!signal.aborted) {
        options = [];
        missed = true;
      }
    } finally {
      if (!signal.aborted) busy = false;
    }
  }

  function choose(place: Place) {
    value = place;
    text = place.label;
    options = [];
    open = false;
  }
</script>

<label class="field">
  <span>{label}</span>
  <input
    bind:value={text}
    {placeholder}
    autocomplete="off"
    oninput={edit}
    onfocus={() => (open = options.length > 0)}
    onblur={() => setTimeout(() => (open = false), 150)}
  />
  {#if open && options.length > 0}
    <ul class="glass list" role="listbox">
      {#each options as o (`${o.latitude},${o.longitude},${o.label}`)}
        <li role="option" aria-selected="false">
          <button type="button" onmousedown={(e) => e.preventDefault()} onclick={() => choose(o)}>{o.label}</button>
        </li>
      {/each}
    </ul>
  {/if}
  {#if busy}
    <span class="hint mono">searching…</span>
  {:else if missed}
    <span class="hint mono">no match, try another spelling or "lat, lon"</span>
  {:else if value}
    <span class="hint mono">{value.latitude.toFixed(4)}, {value.longitude.toFixed(4)}</span>
  {/if}
</label>

<style>
  .field {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 12px;
    color: var(--ink-60);
  }

  input {
    min-height: 44px;
    padding: 0 12px;
    border: 1px solid rgba(16, 16, 20, 0.2);
    background: var(--raised);
    color: var(--ink);
    font: inherit;
    font-size: 14px;
  }

  .hint {
    font-size: 11px;
  }

  .list {
    position: absolute;
    z-index: 20;
    top: 100%;
    left: 0;
    right: 0;
    margin: 2px 0 0;
    padding: 0;
    list-style: none;
    max-height: 260px;
    overflow: auto;
    background: var(--raised);
    border: 1px solid rgba(16, 16, 20, 0.2);
  }

  .list button {
    display: block;
    width: 100%;
    padding: 10px 12px;
    border: 0;
    background: transparent;
    color: var(--ink);
    font: inherit;
    font-size: 13px;
    text-align: left;
    cursor: pointer;
  }

  .list button:hover {
    background: rgba(45, 129, 255, 0.08);
  }
</style>
