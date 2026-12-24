<script lang="ts">
  import { linkUrl } from '../../utils/safe-url.js';
  import type { Snippet } from 'svelte';
  import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { rail } from '../../i18n/groups/rail.js';
  import Tooltip from '../Tooltip/Tooltip.svelte';
  import { getRailListContext } from './rail-icon-context.js';
  import { capCount } from './count.js';
  const t = useMessages(rail);

  type Rest = Omit<HTMLAnchorAttributes & HTMLButtonAttributes, 'class' | 'children' | 'href' | 'onclick' | 'aria-label' | 'aria-current'>;

  /**
   * RailIcon: one tile of an icon-only community rail (a server, a space, an add button). A squircle that rounds
   * from a circle on hover and when selected, a pill on the left edge (tall = selected, short = hover, dot =
   * unread), a mention badge, a tooltip beside it. A link with `href`, a button without. Put it in a `<ul>`
   * (`RailList` is one that reorders). Other attributes go to the link or button.
   */
  interface Props extends Rest {
    /** Name of the tile (the tooltip, and the start of its accessible name). Required: the tile has no text. */
    label: string;
    /** Makes the tile a link; without it a button that runs `onclick` (add, explore, a folder). */
    href?: string;
    /** The tile of the page you are on: `aria-current`, the tall pill, the rounded shape. */
    selected?: boolean;
    /** Something new, without a count: the dot on the pill. Silenced by `muted`. */
    unread?: boolean;
    /** A mention count, drawn on the tile (99+ above 99) and part of its name. Shown even when `muted`. */
    badge?: number;
    /** Quiet: no unread dot, and "muted" in the name. */
    muted?: boolean;
    /** `squircle` (default) is a circle at rest, rounded square on hover and selected; `circle` never changes; `square` is always the rounded square. */
    shape?: 'squircle' | 'circle' | 'square';
    /** `pill` (default) draws the whole pill, `dot` only the unread dot, `none` nothing (an add button). */
    indicator?: 'pill' | 'dot' | 'none';
    /** Id of the tile inside a `RailList`, which reorders by it. */
    id?: string;
    onclick?: (e: MouseEvent) => void;
    /** The picture: an icon or an `Avatar`. Decorative; `label` is the name. */
    children?: Snippet;
    class?: string;
  }
  let {
    label,
    href,
    selected = false,
    unread = false,
    badge,
    muted = false,
    shape = 'squircle',
    indicator = 'pill',
    id,
    onclick,
    children,
    class: className = '',
    ...rest
  }: Props = $props();
  const list = getRailListContext();
  const mentions = $derived(badge && badge > 0 ? badge : 0);
  const showDot = $derived(unread && !muted);
  const name = $derived(
    [
      label,
      muted ? t().rail.muted : mentions ? undefined : showDot ? t().rail.unread : undefined,
      mentions ? t().rail.mentions(mentions) : undefined,
    ].filter(Boolean).join(', ')
  );
</script>

<li
  class="ca-rail-icon {className}"
  data-shape={shape}
  data-indicator={indicator}
  data-selected={selected ? '' : undefined}
  data-unread={showDot || mentions ? '' : undefined}
  data-muted={muted ? '' : undefined}
  data-dnd-item={list && id ? id : undefined}
  data-ca-label={label}
>
  {#if indicator !== 'none'}<span class="ca-rail-icon__pill" aria-hidden="true"></span>{/if}
  <Tooltip content={label} side="right" delay={300}>
    {#snippet triggerChild(props)}
      {#snippet body()}
        {@render children?.()}
        {#if mentions}<span class="ca-rail-icon__badge" aria-hidden="true">{capCount(mentions)}</span>{/if}
      {/snippet}
      {#if href}
        <a
          {...rest}
          {...props}
          href={linkUrl(href)}
          class="ca-rail-icon__tile"
          aria-label={name}
          aria-current={selected ? 'page' : undefined}
          aria-describedby={[list?.instructionsId, rest['aria-describedby']].filter(Boolean).join(' ') || undefined}
          {onclick}
        >{@render body()}</a>
      {:else}
        <button
          type="button"
          {...rest}
          {...props}
          class="ca-rail-icon__tile"
          aria-label={name}
          aria-current={selected ? 'true' : undefined}
          aria-describedby={[list?.instructionsId, rest['aria-describedby']].filter(Boolean).join(' ') || undefined}
          {onclick}
        >{@render body()}</button>
      {/if}
    {/snippet}
  </Tooltip>
</li>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* Tokens (all optional): --ca-rail-tile (size), --ca-rail-tile-radius (the rounded shape), --ca-rail-pill-w,
       --ca-rail-pill-h-dot / -hover / -selected. */
    .ca-rail-icon {
      position: relative;
      display: flex;
      justify-content: center;
      width: 100%;
      list-style: none;
      --ca-rail-tile: var(--ca-space-10);
      --ca-rail-radius-full: calc(var(--ca-rail-tile) / 2);
      --ca-rail-radius-soft: var(--ca-rail-tile-radius, var(--ca-radius-lg));
    }

    .ca-rail-icon__tile {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: var(--ca-rail-tile);
      height: var(--ca-rail-tile);
      box-sizing: border-box;
      padding: 0;
      border: none;
      border-radius: var(--ca-rail-radius-full);
      background: var(--ca-surface-raised, var(--ca-action-hover));
      color: var(--ca-text-secondary);
      text-decoration: none;
      transition:
        border-radius var(--ca-paint-fast) var(--ca-ease-standard),
        background var(--ca-paint-fast) var(--ca-ease-standard),
        color var(--ca-paint-fast) var(--ca-ease-standard);
    }
    .ca-rail-icon__tile > :global(img),
    .ca-rail-icon__tile > :global(.ca-avatar) { border-radius: inherit; }

    .ca-rail-icon[data-shape='square'] .ca-rail-icon__tile { border-radius: var(--ca-rail-radius-soft); }
    .ca-rail-icon[data-shape='squircle'] .ca-rail-icon__tile:hover,
    .ca-rail-icon[data-shape='squircle'][data-selected] .ca-rail-icon__tile { border-radius: var(--ca-rail-radius-soft); }

    .ca-rail-icon__tile:hover { color: var(--ca-text-primary); }
    .ca-rail-icon[data-selected] .ca-rail-icon__tile {
      background: color-mix(in oklab, var(--ca-brand-fill) var(--ca-nav-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-text-primary));
      color: color-mix(in oklab, var(--ca-brand-contrast) var(--ca-nav-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-surface-base));
    }
    .ca-rail-icon[data-muted] .ca-rail-icon__tile { opacity: var(--ca-rail-icon-tile-opacity, 0.6); }

    .ca-rail-icon__badge {
      position: absolute;
      inset-block-end: calc(var(--ca-space-1) * -1);
      inset-inline-end: calc(var(--ca-space-1) * -1);
      min-width: var(--ca-space-4);
      height: var(--ca-space-4);
      padding: 0 var(--ca-space-1);
      box-sizing: border-box;
      border-radius: var(--ca-radius-round);
      background: var(--ca-semantic-error);
      color: var(--ca-semantic-error-contrast, var(--ca-brand-contrast));
      font-size: var(--ca-font-size-nano);
      font-weight: var(--ca-font-weight-semibold);
      line-height: var(--ca-space-4);
      text-align: center;
    }

    /* The pill sits on the rail's left edge, centred on the tile: 0 tall at rest. */
    .ca-rail-icon__pill {
      position: absolute;
      inset-inline-start: 0;
      inset-block-start: 50%;
      width: var(--ca-rail-pill-w, var(--ca-space-1));
      height: 0;
      transform: translateY(-50%);
      border-start-end-radius: var(--ca-radius-round);
      border-end-end-radius: var(--ca-radius-round);
      background: var(--ca-text-primary);
      transition: height var(--ca-paint-fast) var(--ca-ease-standard);
    }
    .ca-rail-icon[data-unread] .ca-rail-icon__pill { height: var(--ca-rail-pill-h-dot, var(--ca-space-2)); }
    .ca-rail-icon[data-indicator='pill']:hover .ca-rail-icon__pill { height: var(--ca-rail-pill-h-hover, var(--ca-space-5)); }
    .ca-rail-icon[data-indicator='pill'][data-selected] .ca-rail-icon__pill { height: var(--ca-rail-pill-h-selected, var(--ca-space-10)); }

    .ca-rail-icon__tile { --ca-focus-offset: var(--ca-border-width-focus); }

    @media (prefers-reduced-motion: reduce) {
      .ca-rail-icon__tile,
      .ca-rail-icon__pill { transition: none; }
    }

    @media (forced-colors: active) {
      .ca-rail-icon__tile { border: var(--ca-border-width) solid CanvasText; }
      .ca-rail-icon__pill { background: CanvasText; }
      .ca-rail-icon[data-selected] .ca-rail-icon__tile { border-color: Highlight; }
    }
}
</style>
