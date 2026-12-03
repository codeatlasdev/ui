<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import SkeletonRows from './SkeletonRows.svelte';
  import type { SkeletonRowsProps } from './types.js';

  /**
   * ListSkeleton: placeholder rows with the geometry of the loaded `SettingItem` rows (they are the same
   * rows, painted as a skeleton), so the list does not jump when the data arrives. `CardListSkeleton` is
   * the same inside a `SettingGroup`. Other attributes go to the root `<div>`.
   */
  interface Props extends SkeletonRowsProps, Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'aria-busy'> {
    class?: string;
  }

  let { rows = 5, description = false, icon = false, chevron = false, class: className = '', ...rest }: Props = $props();
</script>

<div {...rest} class={className} aria-busy="true">
  <SkeletonRows {rows} {description} {icon} {chevron} />
</div>
