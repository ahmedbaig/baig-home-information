<script lang="ts">
  import { untrack } from 'svelte';
  import {
    BASEMAP_URL,
    HOME_TIMEZONE,
    RADAR_FRAME_MS,
    RADAR_OPACITY,
    RADAR_REFRESH_MS,
    RADAR_TILE,
    RADAR_ZOOM,
    RAINVIEWER_URL
  } from '../constants';
  import { parseFeed, tilesFor, type RadarFeed, type RadarFrame } from './radar';
  import type { Place } from './types';

  interface Props {
    place: Place;
  }

  let { place }: Props = $props();

  let feed = $state<RadarFeed | null>(null);
  let failed = $state(false);
  let mode = $state<'radar' | 'infrared'>('radar');
  let frame = $state(0);
  let playing = $state(true);
  let width = $state(800);
  let height = $state(320);

  const modes = $derived([
    { id: 'radar' as const, name: 'Radar' },
    ...(feed?.infrared.length ? [{ id: 'infrared' as const, name: 'Satellite' }] : [])
  ]);
  const frames = $derived<RadarFrame[]>(
    (mode === 'radar' ? feed?.frames : feed?.infrared) ?? []
  );
  const current = $derived(frames[Math.min(frame, frames.length - 1)]);
  const spots = $derived(tilesFor(place.latitude, place.longitude, RADAR_ZOOM, width, height));
  const back = $derived.by(() => {
    const last = frames.findLastIndex((f) => !f.nowcast);
    return last > 0 ? Math.round(((frames[last]?.time ?? 0) - (frames[0]?.time ?? 0)) / 60) : 0;
  });
  const ahead = $derived(frames.some((f) => f.nowcast));

  const stamp = new Intl.DateTimeFormat('en-AU', {
    timeZone: HOME_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  });

  const base = (x: number, y: number) => `${BASEMAP_URL}/${RADAR_ZOOM}/${x}/${y}.png`;
  const layer = (f: RadarFrame, x: number, y: number) =>
    `${feed?.host}${f.path}/${RADAR_TILE}/${RADAR_ZOOM}/${x}/${y}/${mode === 'radar' ? '2/1_1' : '0/0_0'}.png`;

  async function load(signal: AbortSignal) {
    try {
      const res = await fetch(RAINVIEWER_URL, { signal });
      if (!res.ok) throw new Error(String(res.status));
      const next = parseFeed(await res.json());
      if (!feed || next.frames.at(-1)?.time !== feed.frames.at(-1)?.time) {
        const wasLatest = !feed || frame >= feed.frames.length - 1;
        feed = next;
        if (wasLatest) frame = Math.max(0, next.frames.length - 1);
      }
      failed = false;
    } catch {
      if (!signal.aborted) failed = true;
    }
  }

  function seek(i: number) {
    playing = false;
    frame = i;
  }

  $effect(() => {
    const controller = new AbortController();
    untrack(() => void load(controller.signal));
    const timer = setInterval(() => void load(controller.signal), RADAR_REFRESH_MS);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  });

  $effect(() => {
    if (!playing || frames.length < 2) return;
    const timer = setInterval(
      () => (frame = (untrack(() => frame) + 1) % untrack(() => frames.length)),
      RADAR_FRAME_MS
    );
    return () => clearInterval(timer);
  });

  $effect(() => {
    void mode;
    untrack(() => (frame = Math.max(0, frames.length - 1)));
  });
</script>

<section class="glass radar" aria-labelledby="radar-h">
  <div class="bar">
    <h2 id="radar-h">Where the clouds are</h2>
    <div class="chips">
      {#each modes as m (m.id)}
        <button type="button" class={['chip', { on: mode === m.id }]} onclick={() => (mode = m.id)}>
          {m.name}
        </button>
      {/each}
    </div>
  </div>
  <div class="map" bind:clientWidth={width} bind:clientHeight={height} style:--radar-opacity={RADAR_OPACITY}>
    {#each spots as s (`${s.x}-${s.y}-${s.left}`)}
      <img class="base" src={base(s.x, s.y)} alt="" style:left={`${s.left}px`} style:top={`${s.top}px`} />
    {/each}
    {#if feed}
      {#each frames as f, fi (`${mode}-${f.path}`)}
        {#each spots as s (`${s.x}-${s.y}-${s.left}`)}
          <img
            class={['layer', { show: fi === frame }]}
            src={layer(f, s.x, s.y)}
            alt=""
            style:left={`${s.left}px`}
            style:top={`${s.top}px`}
          />
        {/each}
      {/each}
    {/if}
    <span class="dot"></span>
    <span class="mono home">{place.name}</span>
    <span class="glass mono tag left">
      {mode === 'radar' ? 'Radar' : 'Infrared satellite'} · {current ? stamp.format(current.time * 1000) : '—'}{current?.nowcast ? ' · forecast' : ''}
    </span>
    <span class="glass mono tag right">RainViewer</span>
    {#if failed && !feed}
      <span class="glass mono stale">Radar is unavailable right now</span>
    {/if}
    <span class="mono credit">© OpenStreetMap contributors · RainViewer</span>
  </div>
  <div class="foot">
    <button
      type="button"
      class="play"
      aria-label={playing ? 'Pause loop' : 'Play loop'}
      disabled={frames.length < 2}
      onclick={() => (playing = !playing)}
    >
      {playing ? '❚❚' : '▶'}
    </button>
    <div class="frames">
      {#each frames as f, i (f.path)}
        <button
          type="button"
          aria-label={`Frame ${stamp.format(f.time * 1000)}`}
          class={{ now: i === frame, soon: f.nowcast }}
          onclick={() => seek(i)}
        ></button>
      {/each}
    </div>
    <span class="mono range">
      {#if back > 0}−{back} min → now{ahead ? ' → forecast' : ''}{:else}no frames{/if}
    </span>
  </div>
</section>

<style>
  .radar {
    flex: 2 1 520px;
    padding: 0;
    display: flex;
    flex-direction: column;
  }

  .bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 14px 18px;
    border-bottom: 1px solid rgba(16, 16, 20, 0.1);
  }

  h2 {
    margin: 0;
    font-family: var(--font-body);
    font-size: 15px;
    font-weight: 600;
    letter-spacing: 0;
  }

  .chips {
    display: flex;
    gap: 6px;
  }

  .chip {
    display: inline-flex;
    align-items: center;
    min-height: 32px;
    padding: 0 12px;
    border: 1px solid rgba(16, 16, 20, 0.16);
    background: transparent;
    color: rgba(16, 16, 20, 0.74);
    font-size: 12px;
  }

  .chip.on {
    border-color: var(--ink);
    color: var(--ink);
    background: rgba(16, 16, 20, 0.05);
  }

  .map {
    position: relative;
    flex: 1 1 auto;
    min-height: 320px;
    overflow: hidden;
    background-color: var(--sunken);
  }

  .map img {
    position: absolute;
    width: 256px;
    height: 256px;
    max-width: none;
    user-select: none;
    pointer-events: none;
  }

  .map img.base {
    filter: grayscale(1) brightness(1.1) contrast(0.85);
  }

  .map img.layer {
    opacity: 0;
    transition: opacity 120ms linear;
  }

  .map img.layer.show {
    opacity: var(--radar-opacity);
  }

  .credit {
    right: 8px;
    bottom: 6px;
    padding: 2px 6px;
    font-size: 10px;
    color: var(--ink-60);
    background: rgba(250, 249, 247, 0.8);
  }

  .stale {
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    padding: 8px 12px;
    font-size: 12px;
  }

  .map > span {
    position: absolute;
  }



  .dot {
    left: 50%;
    top: 50%;
    translate: -50% -50%;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--ink);
    box-shadow: 0 0 0 4px rgba(16, 16, 20, 0.15);
  }

  .home {
    left: calc(50% + 12px);
    top: calc(50% - 8px);
    font-size: 11px;
  }

  .tag {
    top: 14px;
    padding: 6px 10px;
    font-size: 11px;
  }

  .left {
    left: 14px;
  }

  .right {
    right: 14px;
  }

  .foot {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 18px;
    border-top: 1px solid rgba(16, 16, 20, 0.1);
  }

  .play {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 36px;
    width: 44px;
    padding: 0;
    border: 1px solid rgba(16, 16, 20, 0.4);
    background: transparent;
    color: var(--ink);
    font-size: 14px;
    cursor: pointer;
  }

  .frames {
    flex: 1 1 auto;
    display: flex;
    gap: 2px;
  }

  .frames button {
    flex: 1 1 0;
    height: 14px;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
    position: relative;
  }

  .frames button::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    top: 4px;
    height: 6px;
    background: rgba(16, 16, 20, 0.14);
  }

  .frames button.soon::after {
    background: rgba(45, 129, 255, 0.28);
  }

  .frames button.now::after {
    background: var(--accent);
  }

  .range {
    font-size: 11px;
    color: var(--ink-60);
  }
</style>
