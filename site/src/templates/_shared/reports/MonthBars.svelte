<script lang="ts">
  // Five months as five bars; the two being compared are solid.
  import type { CatTone } from '@codeatlasdev/ui';

  let { values, labels, from, tone, name }: { values: number[]; labels: string[]; from: number; tone: CatTone; name: string } = $props();

  const max = $derived(Math.max(...values, 1));
</script>

<svg viewBox="0 0 100 36" preserveAspectRatio="none" data-tone={tone} role="img" aria-label="{name}: {values.map((v, i) => `${labels[i]} ${v} kg`).join(', ')}">
  {#each values as v, i (i)}
    <rect class={{ on: i === from || i === values.length - 1 }} x={i * 21} y={36 - (v / max) * 36} width="16" height={(v / max) * 36} />
  {/each}
</svg>

<style>
  svg { --torra-bars-h: 2.25rem; width: 100%; height: var(--torra-bars-h); }
  rect { fill: color-mix(in oklab, var(--ca-cat) 35%, transparent); }
  rect.on { fill: var(--ca-cat); }
</style>
