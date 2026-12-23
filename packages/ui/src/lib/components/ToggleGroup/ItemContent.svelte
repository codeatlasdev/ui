<script lang="ts" generics="T extends string">
  import type { Snippet } from 'svelte';
  import type { ToggleGroupItem } from './ToggleGroup.svelte';
  import '../option-swatch.css';

  /** The inside of a `ToggleGroup` or `SegmentedControl` button: icon and label, or the app's `item` snippet. */
  interface Props {
    item:     ToggleGroupItem<T>;
    selected: boolean;
    size:     'sm' | 'md';
    content?: Snippet<[{ item: ToggleGroupItem<T>; selected: boolean }]>;
  }

  let { item, selected, size, content }: Props = $props();
</script>

{#if content}
  {@render content({ item, selected })}
{:else}
  {#if item.color}<span class="ca-option-swatch" style:--_swatch-color={item.color} aria-hidden="true"></span>{/if}
  {#if item.icon}
    {@const Icon = item.icon}
    <Icon size={size === 'sm' ? 14 : 16} stroke-width={2} />
  {/if}
  {#if item.label}<span>{item.label}</span>{/if}
{/if}
