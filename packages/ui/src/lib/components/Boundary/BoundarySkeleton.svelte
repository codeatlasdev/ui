<script lang="ts">
  import type { Snippet } from 'svelte';
  import { devWarn } from '../../utils/dev-warn.js';
  import Skeleton from '../Skeleton/Skeleton.svelte';

  // The first load of a `Boundary`: the final geometry at once, painted only after `delay`.
  let { shape, loading, delay }: { shape: string; loading?: Snippet; delay: number } = $props();

  const parsed = $derived.by(() => {
    const m = /^(list|record|cards):(\d{1,3})$/.exec(shape);
    if (!m || Number(m[2]) < 1) {
      devWarn(`boundary-shape:${shape}`, `Boundary: shape "${shape}" is not \`list:N\`, \`record:N\` or \`cards:N\`; using "list:3".`);
      return { kind: 'list' as const, count: 3 };
    }
    return { kind: m[1] as 'list' | 'record' | 'cards', count: Number(m[2]) };
  });

  // Under about 1 s a progress indicator is noise.
  let shown = $state(false);
  $effect(() => {
    if (delay <= 0) {
      shown = true;
      return;
    }
    const timer = setTimeout(() => (shown = true), delay);
    return () => clearTimeout(timer);
  });
</script>

<div class="ca-boundary__loading" data-shown={shown}>
  {#if loading}
    {@render loading()}
  {:else if parsed.kind === 'cards'}
    <div class="ca-boundary__cards">
      {#each { length: parsed.count } as _, i (i)}
        <Skeleton variant="rounded" height="var(--_card)" />
      {/each}
    </div>
  {:else}
    <div class="ca-boundary__list">
      {#each { length: parsed.count } as _, i (i)}
        {#if parsed.kind === 'record'}
          <div class="ca-boundary__record-row">
            <Skeleton variant="rounded" height="var(--_row)" />
            <Skeleton variant="rounded" height="var(--_row)" />
          </div>
        {:else}
          <Skeleton variant="rounded" height="var(--_row)" />
        {/if}
      {/each}
    </div>
  {/if}
</div>
