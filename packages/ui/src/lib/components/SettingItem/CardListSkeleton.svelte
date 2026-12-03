<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import SettingGroup from './SettingGroup.svelte';
  import SkeletonRows from './SkeletonRows.svelte';
  import type { SkeletonRowsProps } from './types.js';

  /** CardListSkeleton: `ListSkeleton` inside a `SettingGroup`, as tall as the loaded group. */
  interface Props extends SkeletonRowsProps, Omit<ComponentProps<typeof SettingGroup>, 'rows' | 'description' | 'icon' | 'chevron' | 'class' | 'aria-busy' | 'children'> {
    class?: string;
  }

  let { rows = 5, description = false, icon = false, chevron = false, class: className = '', ...rest }: Props = $props();
</script>

<SettingGroup {...rest} class={className} aria-busy="true">
  <SkeletonRows {rows} {description} {icon} {chevron} />
</SettingGroup>
