<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import SettingItem from './SettingItem.svelte';

  /**
   * ListSkeleton: placeholder rows with the geometry of the loaded `SettingItem` rows (they are the same
   * rows, painted as a skeleton), so the list does not jump when the data arrives. `CardListSkeleton` is
   * the same inside a `SettingGroup`. Other attributes go to the root `<div>`.
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'aria-busy'> {
    /** Rows. Default 5. */
    rows?: number;
    /** Reserve the description line of the loaded rows. */
    description?: boolean;
    /** Reserve the leading icon of the loaded rows. */
    icon?: boolean;
    /** Reserve the trailing chevron. */
    chevron?: boolean;
    class?: string;
  }

  let { rows = 5, description = false, icon = false, chevron = false, class: className = '', ...rest }: Props = $props();
</script>

{#snippet placeholder()}<span></span>{/snippet}

<div {...rest} class={className} aria-busy="true">
  {#each { length: rows } as _, i (i)}
    <SettingItem
      skeleton
      label="Loading"
      description={description ? 'Loading' : undefined}
      icon={icon ? placeholder : undefined}
      {chevron}
    />
  {/each}
</div>
