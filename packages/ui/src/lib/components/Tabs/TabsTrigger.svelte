<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import { getTabsContext, idKey } from './tabs-context.js';

  interface Props extends Omit<HTMLButtonAttributes, 'class' | 'children' | 'value' | 'type' | 'role'> {
    value: string;
    disabled?: boolean;
    /** Leading icon in a fixed box (`aria-hidden`, so the label stays the accessible name). */
    icon?: Snippet;
    /**
     * The icon is a brand mark (fixed colors, not a `currentColor` glyph): it is never recolored
     * by the active, hover or disabled state. Pair with `SchemeAsset` for light/dark variants.
     */
    brandIcon?: boolean;
    class?: string;
    children?: Snippet;
  }

  let {
    value,
    disabled = false,
    icon,
    brandIcon = false,
    class: className = '',
    children,
    onclick,
    onfocus,
    ...rest
  }: Props = $props();

  const tabs = getTabsContext();
  const active = $derived(tabs.value === value);
</script>

<button
  {...rest}
  type="button"
  role="tab"
  id={tabs.ids.item('tab', idKey(value))}
  aria-selected={active}
  aria-controls={tabs.hasPanel(value) ? tabs.ids.item('panel', idKey(value)) : undefined}
  {disabled}
  data-state={active ? 'active' : 'inactive'}
  data-value={value}
  data-orientation="horizontal"
  data-disabled={disabled ? '' : undefined}
  class="ca-tabs-trigger {className}"
  data-variant={tabs.variant}
  onclick={(e) => {
    onclick?.(e);
    tabs.select(value);
  }}
  onfocus={(e) => {
    onfocus?.(e);
    if (tabs.activation === 'automatic') tabs.select(value);
  }}
>
  {#if active}<span class="ca-tabs-trigger__marker" aria-hidden="true"></span>{/if}
  {#if icon}
    <span class="ca-tabs-trigger__icon" data-brand={brandIcon ? '' : undefined} aria-hidden="true">{@render icon()}</span>
  {/if}
  {#if children}<span class="ca-tabs-trigger__label">{@render children()}</span>{/if}
</button>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    :global(.ca-tabs-trigger) {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      /* A floor, not a height: at 200% text the label line outgrows it and the strip grows with it (#1862). */
      min-height: var(--ca-tabs-trigger-height, var(--ca-control-height-sm));
      padding: 0 var(--ca-tabs-trigger-padding-x, var(--ca-space-3-5));
      border-radius: var(--ca-tabs-trigger-radius, var(--ca-radius-pill));
      border: none;
      background: transparent;
      color: var(--ca-text-secondary);
      font-family: var(--ca-font-sans);
      font-size: var(--ca-tabs-trigger-font-size, var(--ca-font-size-body2));
      line-height: var(--ca-tabs-trigger-line-height, inherit);
      font-weight: var(--ca-font-weight-medium);
      gap: var(--ca-space-2);
      cursor: pointer;
      white-space: nowrap;
      transition:
        background var(--ca-paint-fast) var(--ca-ease-standard),
        color var(--ca-paint-fast) var(--ca-ease-standard);
    }

    :global(.ca-tabs-trigger:hover:not([disabled])) {
      color: var(--ca-text-primary);
      background: var(--ca-action-hover);
    }

    /* The active pill is a raised neutral one: position takes no strong colour. `--ca-tabs-brand: 100%` (theme
       `components.tabs.tone: "brand"`) mixes it to the brand fill; `--ca-tabs-active-{bg,fg,shadow}` override. */
    :global(.ca-tabs-trigger[data-state='active']) {
      background: var(--ca-tabs-active-bg, color-mix(in oklab, var(--ca-brand-fill) var(--ca-tabs-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-surface-overlay)));
      color: var(--ca-tabs-active-fg, color-mix(in oklab, var(--ca-brand-contrast) var(--ca-tabs-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-text-primary)));
      box-shadow: var(--ca-tabs-active-shadow, inset 0 0 0 var(--ca-border-width) color-mix(in oklab, transparent var(--ca-tabs-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-outline-control)));
    }
    @media (forced-colors: active) {
      :global(.ca-tabs-trigger[data-state='active']:not([data-variant='line'])) {
        outline: var(--ca-border-width-focus) solid Highlight;
        outline-offset: calc(var(--ca-border-width-focus) * -1);
      }
    }

    :global(.ca-tabs-trigger[disabled]) {
      color: var(--ca-text-disabled);
      cursor: not-allowed;
    }
    :global(.ca-tabs-trigger[disabled][data-state='active']) {
      background: var(--ca-action-disabled-bg);
      color: var(--ca-text-disabled);
      box-shadow: none;
    }

    /* line: no fill; the active tab gets a 2px underline that sits on the list's hairline. */
    :global(.ca-tabs-trigger[data-variant='line']) {
      position: relative;
      border-radius: var(--ca-tabs-trigger-radius, var(--ca-radius-sm));
    }
    :global(.ca-tabs-trigger[data-variant='line']::after) {
      content: '';
      position: absolute;
      inset-inline: var(--ca-space-2);
      inset-block-end: 0;
      height: var(--ca-border-width-focus);
      border-radius: var(--ca-radius-pill);
      background: transparent;
      transition: background var(--ca-paint-fast) var(--ca-ease-standard);
    }
    :global(.ca-tabs-trigger[data-variant='line'][data-state='active']) {
      background: transparent;
      color: var(--ca-text-primary);
      box-shadow: none;
    }
    :global(.ca-tabs-trigger[data-variant='line'][data-state='active']::after) {
      background: var(--ca-brand-fill);
    }
    :global(.ca-tabs-trigger[data-variant='line'][disabled][data-state='active']) {
      background: transparent;
    }
    :global(.ca-tabs-trigger[data-variant='line'][disabled][data-state='active']::after) {
      background: var(--ca-text-disabled);
    }
    @media (forced-colors: active) {
      :global(.ca-tabs-trigger[data-variant='line'][data-state='active']::after) {
        background: Highlight;
      }
    }

    /* Fixed icon box: size, gap and alignment never drift between tabs. A brand mark keeps its own
       colors (data-brand): no state color reaches it, so it is never tinted or dimmed. */
    :global(.ca-tabs-trigger__icon) {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex: none;
      inline-size: var(--ca-space-3-5);
      block-size: var(--ca-space-3-5);
    }
    :global(.ca-tabs-trigger__icon :is(svg, img)) {
      inline-size: 100%;
      block-size: 100%;
    }
    :global(.ca-tabs-trigger__icon[data-brand]) {
      color: initial;
      opacity: 1;
    }

    /* The sliding marker (`slideMarkers()` from @codeatlasdev/ui/motion): one element per trigger, drawn only once
       the app opted in. It then takes over the fill (pill) or the underline (line) from the active trigger, so
       the motion helper can carry it to the next tab. A disabled tab keeps painting itself. */
    :global(.ca-tabs-trigger__marker) {
      display: none;
    }
    :global(:root[data-ca-markers] .ca-tabs-trigger) {
      position: relative;
      isolation: isolate;
    }
    :global(:root[data-ca-markers] .ca-tabs-trigger:not([disabled]) .ca-tabs-trigger__marker) {
      display: block;
      position: absolute;
      inset: 0;
      z-index: -1;
      border-radius: inherit;
      background: var(--ca-tabs-active-bg, color-mix(in oklab, var(--ca-brand-fill) var(--ca-tabs-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-surface-overlay)));
      box-shadow: var(--ca-tabs-active-shadow, inset 0 0 0 var(--ca-border-width) color-mix(in oklab, transparent var(--ca-tabs-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-outline-control)));
      pointer-events: none;
    }
    :global(:root[data-ca-markers] .ca-tabs-trigger[data-state='active']:not([disabled], [data-variant='line'])) {
      background: transparent;
      box-shadow: none;
    }
    :global(:root[data-ca-markers] .ca-tabs-trigger[data-variant='line']:not([disabled]) .ca-tabs-trigger__marker) {
      inset: auto var(--ca-space-2) 0;
      height: var(--ca-border-width-focus);
      border-radius: var(--ca-radius-pill);
      background: var(--ca-brand-fill);
      box-shadow: none;
    }
    :global(:root[data-ca-markers] .ca-tabs-trigger[data-variant='line']:not([disabled])::after) {
      background: transparent;
    }
    @media (forced-colors: active) {
      :global(:root[data-ca-markers] .ca-tabs-trigger[data-variant='line']:not([disabled]) .ca-tabs-trigger__marker) {
        background: Highlight;
      }
    }

    :global(.ca-tabs-trigger) { --ca-focus-offset: var(--ca-border-width-focus); }
    /* The line strip has no padding and scrolls sideways (overflow-y hidden), so an outer ring would be
       cut to two side bars: the ring goes inside the tab (#1229). */
    :global(.ca-tabs-list[data-variant='line'] .ca-tabs-trigger) { --ca-focus-offset: calc(var(--ca-border-width-focus) * -1); }

    @media (pointer: coarse) {
      :global(.ca-tabs-trigger) {
        min-height: var(--ca-touch-target);
        padding-inline: var(--ca-tabs-trigger-padding-x, var(--ca-space-4));
      }
    }
}
</style>
