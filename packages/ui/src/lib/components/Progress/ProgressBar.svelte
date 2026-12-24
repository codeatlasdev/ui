<script lang="ts">
  import type { ComponentProps, Snippet } from 'svelte';
  import type Progress from './Progress.svelte';

  // The bar of `Progress` alone, without its strings, marker or ring: what a kit block that draws a plain bar imports.
  type Props = Omit<ComponentProps<typeof Progress>, 'shape' | 'children' | 'tone' | 'marker'> & {
    /** Drawn over the fill, inside the track. */
    mark?: Snippet;
    /** Drawn in place of the track, given the filled percent (`null` while indeterminate). */
    body?: Snippet<[number | null]>;
  };

  let {
    value = 0,
    max = 100,
    indeterminate = false,
    class: className = '',
    label,
    size = 'lg',
    meter = false,
    mark,
    body,
    ...rest
  }: Props = $props();

  let pct = $derived(
    indeterminate ? null : Math.min(100, Math.max(0, (value / max) * 100))
  );
</script>

<div
  aria-label={label}
  {...rest}
  class="ca-progress {className}"
  data-size={size}
  role={meter && !indeterminate ? 'meter' : 'progressbar'}
  aria-valuenow={indeterminate ? undefined : value}
  aria-valuemin={0}
  aria-valuemax={max}
>
  {#if body}
    {@render body(pct)}
  {:else}
  <div class="ca-progress__track">
    <div
      class="ca-progress__indicator{indeterminate ? ' ca-progress__indicator--indeterminate' : ''}"
      style={indeterminate ? undefined : `--ca-x-progress:${pct}%`}
    ></div>
    {@render mark?.()}
  </div>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-progress {
      width: 100%;
    }
    /* A consumer's --ca-progress-height (on the element or an ancestor) wins over the size steps. */
    .ca-progress[data-size='sm'] { --_h: var(--ca-space-1); }
    .ca-progress[data-size='md'] { --_h: var(--ca-space-1-5); }
    .ca-progress[data-size='lg'] { --_h: var(--ca-space-2); }

    .ca-progress__track {
      width: 100%;
      height: var(--ca-progress-height, var(--_h, var(--ca-space-2)));
      background: var(--ca-progress-track, var(--ca-outline-default));
      border-radius: var(--ca-radius-pill);
      overflow: hidden;
      position: relative;
    }

    .ca-progress__indicator {
      height: 100%;
      background: var(--ca-progress-bar, var(--_tone, var(--ca-brand-main)));
      border-radius: var(--ca-radius-pill);
      /* A full-width fill slid in from the start: the track clips it and its end stays round. */
      translate: calc(max(var(--ca-x-progress, 0%), var(--ca-x-progress-min, 0%)) - 100%) 0;
      transition: translate var(--ca-duration-base) var(--ca-ease-standard);
    }
    .ca-progress__indicator:dir(rtl) {
      translate: calc(100% - max(var(--ca-x-progress, 0%), var(--ca-x-progress-min, 0%))) 0;
    }
    @media (forced-colors: active) {
      .ca-progress__track { outline: var(--ca-border-width) solid CanvasText; }
      .ca-progress__indicator { forced-color-adjust: none; background: Highlight; }
    }

    .ca-progress__indicator--indeterminate {
      width: 40% !important;
      translate: none !important;
      animation: ca-progress-shimmer var(--ca-duration-loop) var(--ca-ease-standard) infinite;
    }

    @keyframes ca-progress-shimmer {
      0%   { transform: translateX(-150%); }
      100% { transform: translateX(350%); }
    }
}
</style>
