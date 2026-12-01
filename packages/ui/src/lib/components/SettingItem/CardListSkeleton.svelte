<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import SettingGroup from './SettingGroup.svelte';
  import SettingItem from './SettingItem.svelte';

  /** CardListSkeleton: `ListSkeleton` inside a `SettingGroup`, as tall as the loaded group. */
  interface Props extends Omit<ComponentProps<typeof SettingGroup>, 'rows' | 'description' | 'icon' | 'chevron' | 'class' | 'aria-busy' | 'children'> {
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

<SettingGroup {...rest} class={className} aria-busy="true">
  {#each { length: rows } as _, i (i)}
    <SettingItem
      skeleton
      label="Loading"
      description={description ? 'Loading' : undefined}
      icon={icon ? placeholder : undefined}
      {chevron}
    />
  {/each}
</SettingGroup>
