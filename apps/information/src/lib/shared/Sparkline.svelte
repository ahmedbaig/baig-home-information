<script lang="ts">
  interface Props {
    values: number[];
    min?: number;
    max?: number;
    height?: number;
    label: string;
  }

  let { values, min, max, height = 96, label }: Props = $props();

  const width = 600;
  const low = $derived(min ?? Math.min(...values));
  const high = $derived(max ?? Math.max(...values));
  const points = $derived.by(() => {
    if (values.length < 2) return '';
    const span = high - low || 1;
    return values
      .map((value, i) => {
        const x = (i / (values.length - 1)) * width;
        const y = height - ((value - low) / span) * (height - 8) - 4;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  });
</script>

<svg
  class="spark"
  viewBox={`0 0 ${width} ${height}`}
  preserveAspectRatio="none"
  role="img"
  aria-label={label}
>
  <line x1="0" y1={height - 1} x2={width} y2={height - 1} class="base" />
  {#if points}
    <polyline {points} class="line" />
  {/if}
</svg>

<style>
  .spark {
    display: block;
    width: 100%;
    height: auto;
  }

  .base {
    stroke: var(--line);
    stroke-width: 1;
  }

  .line {
    fill: none;
    stroke: var(--accent);
    stroke-width: 2;
    vector-effect: non-scaling-stroke;
  }
</style>
