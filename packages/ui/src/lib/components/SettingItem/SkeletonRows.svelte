<script lang="ts">
  import SettingItem from './SettingItem.svelte';
  import type { SkeletonRowsProps } from './types.js';

  /** The placeholder rows of `ListSkeleton` and `CardListSkeleton`: `SettingItem`s painted as a skeleton. */
  let { rows, description, icon, chevron }: Required<SkeletonRowsProps> = $props();
</script>

{#snippet placeholder()}<span></span>{/snippet}

{#each { length: rows } as _, i (i)}
  <SettingItem
    skeleton
    label="Loading"
    description={description ? 'Loading' : undefined}
    icon={icon ? placeholder : undefined}
    {chevron}
  />
{/each}
