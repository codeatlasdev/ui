<script lang="ts" generics="T extends { value: string; label: string }">
  // A radio group of pictures: each choice shows what it does. One tab stop; arrows move and choose.
  import type { Snippet } from 'svelte';

  interface Props {
    label: string;
    items: readonly T[];
    value: string;
    onchange: (value: string) => void;
    sample: Snippet<[T]>;
    /** Smallest tile width. */
    min?: string;
  }
  let { label, items, value, onchange, sample, min }: Props = $props();

  const uid = $props.id();
  let group = $state<HTMLElement>();
  const checked = $derived(items.findIndex((i) => i.value === value));

  const STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
  function onkeydown(e: KeyboardEvent) {
    const from = Math.max(checked, 0);
    let next: number;
    if (e.key in STEPS) next = (from + STEPS[e.key] + items.length) % items.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = items.length - 1;
    else return;
    e.preventDefault();
    onchange(items[next].value);
    group?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus();
  }
</script>

<div class="ts-field">
  <span class="ts-label" id="{uid}-label">{label}</span>
  <!-- svelte-ignore a11y_interactive_supports_focus -->
  <div
    bind:this={group}
    class="ts-tiles"
    style={min ? `--ts-tile-min:${min}` : undefined}
    role="radiogroup"
    aria-labelledby="{uid}-label"
    {onkeydown}
  >
    {#each items as item, i (item.value)}
      <button
        type="button"
        role="radio"
        aria-checked={i === checked}
        tabindex={i === Math.max(checked, 0) ? 0 : -1}
        class="ts-tile"
        onclick={() => onchange(item.value)}
      >
        <span class="ts-tile__sample" aria-hidden="true">{@render sample(item)}</span>
        <span class="ts-tile__name">{item.label}</span>
      </button>
    {/each}
  </div>
</div>

<style>
  .ts-tiles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(var(--ts-tile-min, 4.5rem), 1fr));
    gap: var(--ca-space-2);
  }
  .ts-tile {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: var(--ca-space-1);
    min-width: 0;
    min-height: var(--ca-touch-target);
    padding: var(--ca-space-1);
    background: transparent;
    border: 0;
    border-radius: var(--ca-radius-md);
    color: var(--ca-text-secondary);
    font: inherit;
    font-size: var(--ca-font-size-body2);
    transition: transform var(--ca-duration-fast) var(--ca-ease-standard);
  }
  .ts-tile:active { transform: scale(0.96); }
  /* The choice is a filled ink tile with a bold name: it reads without colour. */
  .ts-tile[aria-checked='true'] {
    background: var(--ca-text-primary);
    color: var(--ca-surface-base);
    font-weight: var(--ca-font-weight-bold);
  }
  @media (forced-colors: active) {
    .ts-tile[aria-checked='true'] {
      forced-color-adjust: none;
      background: Highlight;
      color: HighlightText;
    }
  }
  .ts-tile:focus-visible {
    outline: var(--ca-border-width-focus) solid var(--ca-focus-ring);
    outline-offset: var(--ca-focus-ring-offset);
  }
  .ts-tile__sample {
    display: grid;
    place-items: center;
    block-size: var(--ca-space-12);
    border-radius: var(--ca-radius-sm);
    background: var(--ca-surface-sunken);
    color: var(--ca-text-primary);
    overflow: hidden;
  }
  .ts-tile__name { text-align: center; overflow-wrap: anywhere; }
</style>
