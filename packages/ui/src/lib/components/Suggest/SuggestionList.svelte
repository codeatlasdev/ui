<script lang="ts">
  /** Internal: the caret marker and the listbox of `FieldSuggestions`. Render it right after the textarea, inside a `position: relative` box. */
  import type { Snippet } from 'svelte';
  import FloatingLayer from '../Popover/FloatingLayer.svelte';
  import { composer as composerMessages } from '../../i18n/groups/composer.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import type { ComposerSuggestion } from '../Chat/composer.js';
  import type { FieldSuggestions } from './suggestions.js';
  import './suggestions.css';

  interface Props {
    list: FieldSuggestions;
    /** The BEM block whose `__caret`, `__list` and `__opt*` classes are drawn. */
    block: 'ca-composer' | 'ca-mention';
    field: () => HTMLElement | null | undefined;
    option?: Snippet<[ComposerSuggestion]>;
  }
  let { list, block, field, option }: Props = $props();
  const t = useMessages(composerMessages);
</script>

<span bind:this={list.marker} class="{block}__caret" aria-hidden="true"></span>
<FloatingLayer
  anchor={list.marker}
  open={list.open}
  side="top"
  align="start"
  sideOffset={6}
  class="{block}__list glass-overlay"
  role="listbox"
  id={list.listId}
  aria-label={list.active?.label ?? t().composer.suggestions}
  exclude={() => [field()].filter((el) => !!el)}
  onDismiss={(reason) => {
    if (reason !== 'focus-outside') list.close(true);
  }}
>
  {#each list.options as item, i (item.id)}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_interactive_supports_focus -->
    <div
      id={list.optionId(i)}
      class="{block}__opt"
      role="option"
      aria-selected={i === list.hi}
      data-highlighted={i === list.hi ? '' : undefined}
      onpointerdown={list.press}
      onmousedown={(e) => e.preventDefault()}
      onmouseenter={() => (list.hi = i)}
      onclick={() => void list.choose(item)}
    >
      {#if option}{@render option(item)}{:else}
        <span class="{block}__opt-label">{item.label}</span>
        {#if item.hint}<span class="{block}__opt-hint">{item.hint}</span>{/if}
      {/if}
    </div>
  {/each}
</FloatingLayer>
