<script lang="ts">
  import { onDestroy } from 'svelte';

  const modes = ['Radar', 'Satellite', 'Cloud cover'];
  const FRAMES = 12;

  let mode = $state(0);
  let frame = $state(FRAMES - 1);
  let playing = $state(false);
  let timer: ReturnType<typeof setInterval> | undefined;

  function toggle() {
    playing = !playing;
    clearInterval(timer);
    if (!playing) {
      frame = FRAMES - 1;
      return;
    }
    timer = setInterval(() => (frame = (frame + 1) % FRAMES), 400);
  }

  onDestroy(() => clearInterval(timer));
</script>

<section class="glass radar" aria-labelledby="radar-h">
  <div class="bar">
    <h2 id="radar-h">Where the clouds are</h2>
    <div class="chips">
      {#each modes as name, i (name)}
        <button type="button" class={['chip', { on: mode === i }]} onclick={() => (mode = i)}>
          {name}
        </button>
      {/each}
    </div>
  </div>
  <div class="map">
    <span class="cell cell-a"></span>
    <span class="cell cell-b"></span>
    <span class="dot"></span>
    <span class="mono home">Home</span>
    <span class="glass mono tag left">Sydney radar · Terrey Hills · 128 km</span>
    <span class="glass mono tag right">Example cells · loop loads from BOM</span>
  </div>
  <div class="foot">
    <button type="button" class="play" aria-label={playing ? 'Pause loop' : 'Play loop'} onclick={toggle}>
      {playing ? '❚❚' : '▶'}
    </button>
    <div class="frames" aria-hidden="true">
      {#each Array.from({ length: FRAMES }, (_, i) => i) as i (i)}
        <span class={{ now: i === frame }}></span>
      {/each}
    </div>
    <span class="mono range">−60 min → now</span>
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
    background-color: var(--sunken);
    background-image:
      linear-gradient(rgba(16, 16, 20, 0.06) 1px, transparent 1px),
      linear-gradient(90deg, rgba(16, 16, 20, 0.06) 1px, transparent 1px);
    background-size: 40px 40px;
  }

  .map > span {
    position: absolute;
  }

  .cell-a {
    left: 30%;
    top: 22%;
    width: 26%;
    height: 30%;
    background: rgba(45, 129, 255, 0.18);
    border: 1px solid rgba(45, 129, 255, 0.35);
  }

  .cell-b {
    left: 48%;
    top: 38%;
    width: 14%;
    height: 16%;
    background: rgba(22, 89, 196, 0.32);
  }

  .dot {
    left: 56%;
    top: 52%;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--ink);
    box-shadow: 0 0 0 4px rgba(16, 16, 20, 0.15);
  }

  .home {
    left: calc(56% + 16px);
    top: calc(52% - 4px);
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

  .frames span {
    flex: 1 1 0;
    height: 6px;
    background: rgba(16, 16, 20, 0.14);
  }

  .frames span.now {
    background: var(--accent);
  }

  .range {
    font-size: 11px;
    color: var(--ink-60);
  }
</style>
