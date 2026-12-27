<script lang="ts">
  import '../Button/label-icon.css';
  import { linkUrl } from '../../utils/safe-url.js';
  import type { Snippet } from 'svelte';
  import { getContext } from 'svelte';
  import type { HTMLAnchorAttributes } from 'svelte/elements';
  import type { IconSource } from '../../types.js';
  import IconSlot from '../IconSlot.svelte';
  import { DEV } from 'esm-env';
  import { type NavBadgeTone, warnToneLabel } from '../AppShell/types.js';
  import { NAVMENU_CONTEXT, NAVMENU_PANEL_CONTEXT, type NavMenuContext } from './navmenu-context.js';

  interface Props extends Omit<HTMLAnchorAttributes, 'class' | 'children'> {
    class?: string;
    /** Link target. */
    href?: string;
    /** The link is the current page: sets `aria-current="page"`. */
    current?: boolean;
    /** A second line under the title, part of the link's accessible name. Panel links only. */
    description?: string;
    /** Icon in a block before the title (decorative). The block is filled with the brand color on the current link. */
    icon?: IconSource;
    /** A count after the title (unread items), part of the link's name as a bare number. */
    badge?: number | string;
    /** Colour of `badge`. Default `'brand'`; another tone needs a `badgeLabel`. */
    badgeTone?: NavBadgeTone;
    /** Accessible text for `badge` ("3 waiting"), read in place of the bare number. */
    badgeLabel?: string;
    children?: Snippet;
  }

  let {
    class: className = '',
    href,
    current = false,
    description,
    icon,
    badge,
    badgeTone,
    badgeLabel,
    children,
    onclick,
    ...rest
  }: Props = $props();

  const nav = getContext<NavMenuContext | undefined>(NAVMENU_CONTEXT);
  /** A link inside a panel (the panel is in the top layer, outside the list) is not a top-level roving item. */
  const inPanel = getContext<boolean | undefined>(NAVMENU_PANEL_CONTEXT) === true;
  if (DEV) $effect(() => {
    if (badge !== undefined && badge !== '') warnToneLabel('NavigationMenuLink', { label: href ?? '', badgeTone, badgeLabel });
  });
</script>

{#snippet anchor()}
  <a
    {...rest}
    href={linkUrl(href)}
    class="ca-navmenu__link {className}"
    aria-current={current ? 'page' : undefined}
    data-ca-navmenu-item={inPanel ? undefined : ''}
    data-current={current ? '' : undefined}
    onclick={(e) => {
      onclick?.(e);
      nav?.set(null);
    }}
  >
    <!-- In a panel the icon sits in a tinted block; in the bar it is the plain icon of a group's button (#1819). -->
    {#if icon}<span class={inPanel ? 'ca-navmenu__block' : 'ca-navmenu__icon'} aria-hidden="true"><IconSlot {icon} size={16} /></span>{/if}
    <span class="ca-navmenu__text">
      <span class={['ca-navmenu__title ca-navmenu__label', { 'ca-sr-only': icon && !current && !inPanel && nav?.labels === 'current' }]}>{@render children?.()}</span>
      {#if description}<span class="ca-navmenu__desc">{description}</span>{/if}
    </span>
    {#if badge !== undefined && badge !== ''}<span class="ca-navmenu__badge" data-tone={badgeTone} aria-hidden={badgeLabel ? 'true' : undefined}>{badge}</span>{#if badgeLabel}<span class="ca-sr-only">, {badgeLabel}</span>{/if}{/if}
  </a>
{/snippet}

{#if inPanel}
  {@render anchor()}
{:else}
  <li class="ca-navmenu__entry">{@render anchor()}</li>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    :global(.ca-navmenu__link) {
      display: flex;
      align-items: center;
      gap: var(--ca-space-3);
      padding: var(--ca-space-2) var(--ca-space-3);
      border-radius: var(--ca-radius-sm);
      color: var(--ca-text-primary);
      text-decoration: none;
      font-size: var(--ca-font-size-body2);
    }
    /* In the bar a link is the peer of a group's button: the same height, padding and icon gap (#1819). */
    :global(.ca-navmenu__list > .ca-navmenu__entry > .ca-navmenu__link) {
      block-size: var(--ca-control-height);
      padding-block: 0;
      gap: var(--ca-space-1);
    }
    /* An item of the pill is a pill: the bar's rounded clip would cut a square fill's corners. */
    :global(.ca-navmenu[data-variant='pill'] .ca-navmenu__list > .ca-navmenu__entry > :is(.ca-navmenu__link, .ca-navmenu__trigger)) {
      border-radius: var(--ca-radius-pill);
    }
    :global(.ca-navmenu__link:hover) {
      background: var(--ca-action-hover);
    }
    :global(.ca-navmenu__link[data-current]) {
      color: var(--ca-brand-text);
      font-weight: var(--ca-font-weight-semibold);
    }
    :global(.ca-navmenu__text) {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: var(--ca-space-0-5, 2px);
      min-inline-size: 0;
    }
    /* The icon block: a tinted square, filled with the brand pair on the current link. */
    :global(.ca-navmenu__block) {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex: none;
      inline-size: var(--ca-space-8);
      block-size: var(--ca-space-8);
      border-radius: var(--ca-radius-sm);
      background: color-mix(in oklab, var(--ca-brand-main) 14%, transparent);
      color: var(--ca-brand-text);
    }
    :global(.ca-navmenu__link[data-current] .ca-navmenu__block) {
      background: var(--ca-brand-fill);
      color: var(--ca-brand-contrast);
    }
    :global(.ca-navmenu__title) {
      font-weight: var(--ca-font-weight-medium);
    }
    :global(.ca-navmenu__desc) {
      color: var(--ca-text-secondary);
      font-size: var(--ca-font-size-caption);
    }
}
</style>
