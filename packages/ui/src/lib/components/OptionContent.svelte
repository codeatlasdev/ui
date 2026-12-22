<script lang="ts" generics="O extends { label: string; description?: string }">
  import type { Snippet } from 'svelte';

  /** The inside of a `Select` or `Combobox` option row: the label, its `description`, or the app's `option` snippet. */
  interface Props {
    block:    'ca-sel' | 'ca-combobox';
    item:     O;
    selected: boolean;
    content?: Snippet<[{ option: O; selected: boolean }]>;
    /** Replaces the label text (a highlighted match). */
    children?: Snippet;
  }

  let { block, item, selected, content, children }: Props = $props();
</script>

{#snippet label()}<span class="{block}__item-label">{#if children}{@render children()}{:else}{item.label}{/if}</span>{/snippet}

{#if content}
  <span class="{block}__item-text">{@render content({ option: item, selected })}</span>
{:else if item.description}
  <span class="{block}__item-text">{@render label()}{' '}<span class="{block}__item-description">{item.description}</span></span>
{:else}
  {@render label()}
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    :global(.ca-sel__item-text),
    :global(.ca-combobox__item-text) {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-width: 0;
    }

    :global(.ca-sel__item-description),
    :global(.ca-combobox__item-description) {
      font-size: var(--ca-font-size-caption);
      font-weight: var(--ca-font-weight-regular);
      color: var(--ca-text-secondary);
      overflow-wrap: anywhere;
    }
}
</style>
