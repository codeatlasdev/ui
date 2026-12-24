<script lang="ts" generics="O extends { label: string; description?: string; color?: string }">
  import { safeColor } from '../utils/safe-color.js';
  import type { Snippet } from 'svelte';
  import './option-swatch.css';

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

  // Whole names, not `{block}__…`: they are public CSS hooks, and a search has to find where they are written.
  const CLASSES = {
    'ca-sel': { text: 'ca-sel__item-text', label: 'ca-sel__item-label', description: 'ca-sel__item-description' },
    'ca-combobox': { text: 'ca-combobox__item-text', label: 'ca-combobox__item-label', description: 'ca-combobox__item-description' },
  };
  const c = $derived(CLASSES[block]);
</script>

{#snippet label()}<span class={c.label}>{#if children}{@render children()}{:else}{item.label}{/if}</span>{/snippet}

{#if block === 'ca-sel' && item.color && !content}<i class="ca-option-swatch" style:--_swatch-color={safeColor(item.color, 'Select')} aria-hidden="true"></i>{/if}
{#if content}
  <span class={c.text}>{@render content({ option: item, selected })}</span>
{:else if item.description}
  <span class={c.text}>{@render label()}{' '}<span class={c.description}>{item.description}</span></span>
{:else}
  {@render label()}
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* Beside a swatch the label takes the row, so it stays by its dot. */
    :global(.ca-sel__item-label) { flex: 1; }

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
