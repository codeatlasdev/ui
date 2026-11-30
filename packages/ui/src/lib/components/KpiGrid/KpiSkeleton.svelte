<script lang="ts">
  /**
   * KpiSkeleton: the loading placeholder of a KpiGrid. It renders real KpiCards in `skeleton`, so each one is
   * exactly as tall as the loaded card and nothing moves when the numbers arrive.
   *
   *   {#if loading}<KpiSkeleton count={4} variant="strip" />{:else}<KpiGrid variant="strip">…</KpiGrid>{/if}
   */
  import KpiCard from '../KpiCard/KpiCard.svelte';
  import KpiGrid from './KpiGrid.svelte';

  interface Props {
    /** How many placeholders. Default 4. */
    count?: number;
    /** Same as `KpiGrid`. Default `'cards'`. */
    variant?: 'cards' | 'strip';
    /** Reserve the context line (`hint`) of the loaded cards. Default true. */
    hint?: boolean;
    /** Extra class names on the grid. */
    gridClassName?: string;
  }

  let { count = 4, variant = 'cards', hint = true, gridClassName = '' }: Props = $props();
</script>

<KpiGrid {variant} class={gridClassName}>
  {#each { length: count } as _, i (i)}
    <KpiCard skeleton title="Loading" value="0" hint={hint ? 'Loading' : ''} animate={false} />
  {/each}
</KpiGrid>
