<script lang="ts" generics="T extends string = string">
  import type { HTMLAttributes } from 'svelte/elements';
  import { tick, untrack, type Snippet } from 'svelte';
  import { rovingFocus } from '../../primitives/index.js';
  import { reducedMotion } from '../../stores/reduced-motion.svelte.js';
  import type { ToggleGroupItem } from './ToggleGroup.svelte';
  import { cutValues, onLayoutChange, revealSegment, roomOf, thumbBox, wheelScroll } from './segmented.js';
  import ItemContent from './ItemContent.svelte';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'aria-label' | 'onchange' | 'role'> {
    /** One of the `items` values; `T` is inferred from them, so a literal union stays narrow (#1235). */
    value?: T;
    items: ToggleGroupItem<T>[];
    /** Draws the inside of each button instead of the icon and label. The button is still named by `aria-label`, else `label`. */
    item?: Snippet<[{ item: ToggleGroupItem<T>; selected: boolean }]>;
    size?: 'sm' | 'md';
    disabled?: boolean;
    fullWidth?: boolean;
    /**
     * `auto` (default): equal columns while every label fits; a longer label widens its own column and the strip
     * scrolls sideways when even that does not fit, so no label is cut (#1293). `equal`: one shared column width,
     * long labels end in an ellipsis (with `title`). `content`: each segment is as wide as its label.
     */
    sizing?: 'auto' | 'equal' | 'content';
    /**
     * When the segments do not fit their container: `scroll` (default) scrolls the strip sideways; `stack` lays
     * the same options out as rows, one per line, and back to a strip once it fits (#1825).
     */
    overflow?: 'scroll' | 'stack';
    class?: string;
    'aria-label'?: string;
    onchange?: (value: T) => void;
  }

  let {
    value = $bindable(),
    items,
    item: itemContent,
    size = 'md',
    disabled = false,
    fullWidth = false,
    sizing = 'auto',
    overflow = 'scroll',
    class: className = '',
    'aria-label': ariaLabel,
    onchange,
    style,
    ...rest
  }: Props = $props();

  // `''` (no enabled item) is outside `T`; it only ever means "nothing selected".
  if (value === undefined) value = untrack(() => items.find((i) => !i.disabled)?.value ?? ('' as T));

  const index = $derived(items.findIndex((i) => i.value === value));
  // auto and content place the thumb from the measured segment; equal moves it by whole columns in CSS.
  const measured = $derived(sizing !== 'equal');

  // A segmented control always has a selection: pressing the active segment is a no-op.
  function select(item: ToggleGroupItem<T>) {
    if (disabled || item.disabled || item.value === value) return;
    value = item.value;
    onchange?.(item.value);
  }

  // The segments are radios: every arrow moves, as in a native radio group, so a stacked track reads Up and Down.
  function roving(node: HTMLElement) {
    return rovingFocus(node, { selector: '.ca-seg__item', orientation: 'both' });
  }

  // Measured sizing: segments have different widths, so the thumb is placed on the active segment's box.
  let root = $state<HTMLElement>();
  let thumbLeft = $state(0);
  let thumbWidth = $state(0);
  const measure = () => {
    const box = root && thumbBox(root, index);
    if (box) ({ left: thumbLeft, width: thumbWidth } = box);
  };
  // A long option selected at mount or from outside is scrolled into the track.
  const reveal = () => root && revealSegment(root, index);

  // overflow="stack": rows once the strip is wider than its box, a strip again once the parent has room for the
  // width the strip needed. New items measure as a strip first.
  let stacked = $state(false);
  $effect(() => {
    if (overflow !== 'stack' || !root) return;
    void items;
    const node = root;
    let needed = 0;
    untrack(() => (stacked = false));
    const check = () => {
      if (!stacked) {
        needed = node.scrollWidth;
        if (needed > node.clientWidth + 1) stacked = true;
      } else if (node.parentElement && needed <= roomOf(node.parentElement)) stacked = false;
    };
    return onLayoutChange(node.parentElement ? [node, node.parentElement] : [node], check);
  });

  // Re-measure on selection, label/item changes, any size change of the track or a segment
  // (container resize, locale change that lengthens labels) and once web fonts have loaded.
  $effect(() => {
    if (!measured || !root) return;
    void index;
    void items;
    const node = root;
    const settle = () => {
      measure();
      reveal();
    };
    measure();
    void tick().then(settle);
    return onLayoutChange([node, ...node.querySelectorAll('.ca-seg__item')], measure, settle);
  });

  // Equal columns shrink and cut a long label with an ellipsis: that label carries its full text
  // as `title`, so a pointer can still read it; one that fits gets none (#1051).
  let cut = $state<ReadonlySet<string>>(new Set());
  $effect(() => {
    if (measured || !root) return;
    void items;
    const node = root;
    const check = () => {
      const next = cutValues(node, items.map((i) => i.value));
      // Untracked: the effect re-runs on items and size, not on its own result.
      const prev = untrack(() => cut);
      if (next.size !== prev.size || [...next].some((v) => !prev.has(v))) cut = next;
    };
    check();
    return onLayoutChange([node], check);
  });

  const wheel = (node: HTMLElement) => (measured ? wheelScroll(node) : undefined);
</script>

<div {...rest}
  role="group"
  aria-label={ariaLabel}
  data-orientation="horizontal"
  data-disabled={disabled ? '' : undefined}
  class="ca-seg ca-seg--{size} {className}"
  data-no-motion={reducedMotion.value ? '' : undefined}
  style="--seg-count:{items.length};--seg-index:{Math.max(index, 0)}{measured
    ? `;--seg-left:${thumbLeft}px;--seg-width:${thumbWidth}px`
    : ''};{style ?? ''}"
  data-fullwidth={fullWidth ? '' : undefined}
  data-sizing={measured ? sizing : undefined}
  data-stacked={stacked ? '' : undefined}
  bind:this={root}
  {@attach roving}
  {@attach wheel}
>
  {#if index >= 0}<span class="ca-seg__thumb" aria-hidden="true"></span>{/if}
  {#each items as item (item.value)}
    {@const on = item.value === value}
    {@const off = disabled || !!item.disabled}
    <button
      type="button"
      role="radio"
      aria-checked={on}
      aria-label={item['aria-label'] ?? (itemContent ? item.label : undefined)}
      title={item.label && cut.has(item.value) ? item.label : undefined}
      disabled={off}
      data-state={on ? 'on' : 'off'}
      data-disabled={off ? '' : undefined}
      data-orientation="horizontal"
      class="ca-seg__item"
      onclick={() => select(item)}
    >
      <ItemContent {item} selected={on} {size} content={itemContent} />
    </button>
  {/each}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    :global(.ca-seg) {
      --seg-pad: var(--ca-space-0-5);
      position: relative;
      display: inline-grid;
      grid-auto-flow: column;
      /* Equal columns that may shrink: in a narrow slot labels truncate instead of the
         control pushing past its container. */
      grid-auto-columns: minmax(0, 1fr);
      column-gap: var(--ca-seg-gap, 0px);
      max-width: 100%;
      padding: var(--seg-pad);
      border-radius: var(--ca-radius-control);
      background: var(--ca-surface-raised);
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      font-family: var(--ca-font-sans);
      isolation: isolate;
    }

    :global(.ca-seg[data-fullwidth]) {
      display: grid;
      width: 100%;
    }

    /* Measured sizing (auto, content): segments are never shrunk below their label, so nothing is cut. A
       track wider than its container scrolls sideways with a hidden scrollbar; the vertical
       gesture still scrolls the page. content: each segment as wide as its label. */
    :global(.ca-seg[data-sizing]) {
      grid-auto-columns: max-content;
      overflow-x: auto;
      overscroll-behavior-x: contain;
      scrollbar-width: none;
    }

    /* auto: equal shares of the track while every label fits in one; a longer label widens only its own column. */
    :global(.ca-seg[data-sizing='auto']) {
      grid-auto-columns: minmax(max-content, 1fr);
    }

    :global(.ca-seg[data-sizing]::-webkit-scrollbar) {
      display: none;
    }

    :global(.ca-seg[data-sizing] .ca-seg__item) {
      overflow: visible;
    }

    /* Thumb: one column wide, moved by whole-column steps (100% of its own width per index).
       With a gap the step is one column plus one gap. */
    :global(.ca-seg__thumb) {
      position: absolute;
      z-index: 0;
      top: var(--seg-pad);
      bottom: var(--seg-pad);
      left: var(--seg-pad);
      width: calc((100% - 2 * var(--seg-pad) - (var(--seg-count) - 1) * var(--ca-seg-gap, 0px)) / var(--seg-count));
      border-radius: calc(var(--ca-radius-control) - var(--ca-space-0-5));
      background: var(--ca-surface-overlay);
      box-shadow:
        var(--ca-shadow-sm),
        0 0 0 var(--ca-border-width) color-mix(in oklab, var(--ca-state-indicator) var(--ca-seg-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-outline-control));
      transform: translateX(calc(var(--seg-index) * (100% + var(--ca-seg-gap, 0px))));
      transition: transform var(--ca-duration-base) var(--ca-ease-spring);
      pointer-events: none;
    }

    /* Measured sizing: the thumb sits on the measured segment (offset and width, set by script). */
    :global(.ca-seg[data-sizing] .ca-seg__thumb) {
      left: 0;
      width: var(--seg-width);
      transform: translateX(var(--seg-left));
      transition:
        transform var(--ca-duration-base) var(--ca-ease-spring),
        width calc(var(--ca-duration-base) * var(--ca-paint-scale, 1)) var(--ca-ease-spring);
    }

    :global(.ca-seg[data-no-motion] .ca-seg__thumb),
    :global(.ca-seg[data-no-motion][data-sizing] .ca-seg__thumb) {
      transition: none;
    }

    @media (prefers-reduced-motion: reduce) {
      :global(.ca-seg__thumb),
      :global(.ca-seg[data-sizing] .ca-seg__thumb) {
        transition: none;
      }
    }

    /* Stacked (overflow="stack"): one option per row, each as wide as the track; the selected row is filled in place
       of the sliding thumb, whose measured box is a row's. */
    :global(.ca-seg[data-stacked]) {
      grid-auto-flow: row;
      grid-auto-columns: auto;
      overflow-x: visible;
    }
    :global(.ca-seg[data-stacked] .ca-seg__item) { justify-content: flex-start; white-space: normal; text-align: start; }
    :global(.ca-seg[data-stacked] .ca-seg__thumb) { display: none; }
    :global(.ca-seg[data-stacked] .ca-seg__item[data-state='on']) {
      background: var(--ca-surface-overlay);
      box-shadow: var(--ca-shadow-sm), 0 0 0 var(--ca-border-width) color-mix(in oklab, var(--ca-state-indicator) var(--ca-seg-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-outline-control));
    }

    :global(.ca-seg__item) {
      position: relative;
      z-index: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--ca-space-1-5);
      border: none;
      border-radius: calc(var(--ca-radius-control) - var(--ca-space-0-5));
      background: transparent;
      color: var(--ca-text-secondary);
      font-family: inherit;
      font-weight: var(--ca-font-weight-medium);
      white-space: nowrap;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      cursor: pointer;
      transition: color var(--ca-paint-fast) var(--ca-ease-standard);
    }

    /* Item tokens: --ca-seg-<sm|md>-item-* (one size) beat --ca-seg-item-* (both); unset, the sizes below. */
    :global(.ca-seg--sm .ca-seg__item) {
      min-height: calc(var(--ca-space-6) + var(--ca-space-0-5));
      padding: 0 var(--ca-seg-sm-item-padding-x, var(--ca-seg-item-padding-x, var(--ca-space-3)));
      font-size: var(--ca-seg-sm-item-font-size, var(--ca-seg-item-font-size, var(--ca-font-size-caption)));
      line-height: var(--ca-seg-sm-item-line-height, var(--ca-seg-item-line-height, inherit));
    }

    :global(.ca-seg--md .ca-seg__item) {
      min-height: var(--ca-control-height-sm);
      padding: 0 var(--ca-seg-md-item-padding-x, var(--ca-seg-item-padding-x, var(--ca-space-4)));
      font-size: var(--ca-seg-md-item-font-size, var(--ca-seg-item-font-size, var(--ca-font-size-body2)));
      line-height: var(--ca-seg-md-item-line-height, var(--ca-seg-item-line-height, inherit));
    }

    :global(.ca-seg__item:hover:not([disabled])) {
      color: var(--ca-text-primary);
    }

    /* Neutral by default; `--ca-seg-brand: 100%` (theme `components.segmented.tone: "brand"`) mixes to brand. */
    :global(.ca-seg__item[data-state='on']) {
      color: color-mix(in oklab, var(--ca-brand-text) var(--ca-seg-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-text-primary));
    }

    /* Measured sizing scrolls sideways, and the scroller clips the outer ring (#1229): draw it inside. */
    :global(.ca-seg[data-sizing] .ca-seg__item) { --ca-focus-offset: calc(var(--ca-border-width-focus) * -1); }

    :global(.ca-seg__item[disabled]),
    :global(.ca-seg__item[disabled][data-state='on']) {
      cursor: not-allowed;
      color: var(--ca-text-disabled);
    }

    @media (pointer: coarse) {
      :global(.ca-seg .ca-seg__item) {
        min-height: var(--ca-touch-target);
        min-width: var(--ca-touch-target);
      }
    }
}
</style>
