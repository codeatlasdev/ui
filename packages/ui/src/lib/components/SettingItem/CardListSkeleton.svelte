<script lang="ts">
  import SettingGroup from './SettingGroup.svelte';
  import SettingItem from './SettingItem.svelte';

  /** CardListSkeleton: `ListSkeleton` inside a `SettingGroup`, as tall as the loaded group. */
  interface Props {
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

  let { rows = 5, description = false, icon = false, chevron = false, class: className = '' }: Props = $props();
</script>

{#snippet placeholder()}<span></span>{/snippet}

<SettingGroup class={className} aria-busy="true">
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
