<script lang="ts">
  import { getContext, setContext, type Snippet } from 'svelte';
  import { ChevronDown } from '@lucide/svelte';
  import { createAttachmentKey } from 'svelte/attachments';
  import { focusables, modalBlocks } from '../../primitives/index.js';
  import type { IconSource } from '../../types.js';
  import IconSlot from '../IconSlot.svelte';
  import { DEV } from 'esm-env';
  import { type NavBadgeTone, warnToneLabel } from '../AppShell/types.js';
  import { uid } from '../../utils/index.js';
  import FloatingLayer from '../Popover/FloatingLayer.svelte';
  import { NAVMENU_CONTEXT, NAVMENU_PANEL_CONTEXT, type NavMenuContext } from './navmenu-context.js';

  interface Props {
    class?: string;
    /** Text of the disclosure button. */
    label: string;
    /** Icon before the label (decorative: the label stays the name). */
    icon?: IconSource;
    /** This group holds the current page: the button is marked (`aria-current`, `data-current`) and, in the `pill`, filled with the brand color. */
    current?: boolean;
    /** A count after the label (unread items). It is part of the button's name as a bare number. */
    badge?: number | string;
    /** Colour of `badge`. Default `'brand'`; another tone needs a `badgeLabel`. */
    badgeTone?: NavBadgeTone;
    /** Accessible text for `badge` ("3 waiting"), read in place of the bare number. */
    badgeLabel?: string;
    /** Panel content: `NavigationMenuSection`s, `NavigationMenuLink`s, or any links and text. */
    children?: Snippet;
    /** Class on the panel. */
    panelClass?: string;
    /** Alignment against the button. Ignored in the `pill` variant, whose panels are centered under the bar. */
    align?: 'start' | 'center' | 'end';
    /** Columns of the panel. Default: two when it holds two or more sections, else one. */
    columns?: 1 | 2;
  }

  let {
    class: className = '',
    label,
    icon,
    current = false,
    badge,
    badgeTone,
    badgeLabel,
    children,
    panelClass = '',
    align = 'start',
    columns,
  }: Props = $props();

  const nav = getContext<NavMenuContext | undefined>(NAVMENU_CONTEXT);
  if (!nav) throw new Error('NavigationMenuItem must be used inside a NavigationMenu');
  setContext(NAVMENU_PANEL_CONTEXT, true);
  if (DEV) $effect(() => {
    if (badge !== undefined && badge !== '') warnToneLabel('NavigationMenuItem', { label, badgeTone, badgeLabel });
  });

  const id = uid('navmenu');
  const open = $derived(nav.openId === id);
  let button = $state<HTMLElement | null>(null);
  let panel = $state<HTMLElement | null>(null);

  const key = createAttachmentKey();
  const attach = (node: HTMLElement) => {
    button = node;
    return () => (button = null);
  };

  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && open) {
      e.stopPropagation();
      nav?.set(null);
    } else if (e.key === 'ArrowDown') {
      // Open (pinned: a key) and step into the panel: a disclosure is not a menu, but Down is the usual way in.
      e.preventDefault();
      e.stopPropagation();
      nav?.set(id, true);
      requestAnimationFrame(() => (panel ? focusables(panel)[0]?.focus() : undefined));
    } else if (e.key === 'Tab' && !e.shiftKey && open && panel) {
      // The panel is portaled to the top layer, so natural Tab order would skip it.
      const first = focusables(panel)[0];
      if (first) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  function onPanelKeydown(e: KeyboardEvent) {
    const links = panel ? focusables(panel) : [];
    const i = links.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = e.key === 'ArrowDown' ? links[i + 1] : links[i - 1];
      next?.focus();
    } else if (e.key === 'Tab') {
      // Leaving the panel from its last link goes on to the next top-level item; from the first, back to the button.
      if (e.shiftKey && i <= 0) {
        e.preventDefault();
        nav?.set(null);
        button?.focus({ preventScroll: true });
      } else if (!e.shiftKey && i === links.length - 1) {
        nav?.set(null);
        const items = Array.from(
          button?.closest('ul')?.querySelectorAll<HTMLElement>('[data-ca-navmenu-item]') ?? []
        );
        const next = items[items.indexOf(button as HTMLElement) + 1];
        if (next) {
          e.preventDefault();
          next.tabIndex = 0;
          next.focus();
        }
      }
    }
  }

  const triggerAttrs = $derived({
    id: `${id}-button`,
    'aria-expanded': open,
    'aria-controls': open ? `${id}-panel` : undefined,
    'aria-current': current ? ('true' as const) : undefined,
    'data-current': current ? '' : undefined,
    'data-state': open ? 'open' : 'closed',
    'data-ca-navmenu-item': '',
    [key]: attach,
  });

  // Hover opens only on real pointer movement: a panel that mounts under a resting cursor stays shut. Touch uses the click.
  let armed = true;
  /** The pointer's last position over the button: the apex of the safe triangle when it leaves. */
  let last: { x: number; y: number } | undefined;
  // No clock (#1078): a pointer click on a panel the hover opened pins it, whenever it comes; a click
  // on a pinned panel closes it; a click on a closed one opens it pinned. A key (Enter/Space
  // synthesize a click with `detail` 0) never follows a hover, so it toggles: a keyboard user can
  // always close what is open, and a panel it opens is pinned.
  function onclick(e: MouseEvent) {
    if (!nav) return;
    if (e.detail > 0) {
      if (open && nav.pinned) nav.set(null);
      else nav.set(id, true);
      return;
    }
    if (open) return nav.set(null);
    nav.set(id, true);
    if (nav.focusOnOpen === 'first')
      requestAnimationFrame(() => (panel ? focusables(panel)[0]?.focus() : undefined));
  }
</script>

<li class="ca-navmenu__entry">
  <button
    {...triggerAttrs}
    type="button"
    class="ca-navmenu__trigger {className}"
    {onclick}
    {onkeydown}
    onpointermove={(e) => {
      last = { x: e.clientX, y: e.clientY };
      if (e.pointerType === 'touch' || !armed || modalBlocks(button)) return;
      // Disarm only when the menu took it: a crossing ignored on the way to an open panel asks again.
      armed = !nav.enter(id, { x: e.clientX, y: e.clientY });
    }}
    onpointerleave={(e) => {
      armed = true;
      if (e.pointerType === 'touch') return;
      nav.leave();
      // Heading for the panel: hold the close while the pointer stays in the triangle toward it. The
      // apex is the last point inside the button: `pointerleave` already carries the point outside.
      if (open && panel) nav.aim(last ?? { x: e.clientX, y: e.clientY }, panel.getBoundingClientRect());
    }}
  >
    {#if icon}<span class="ca-navmenu__icon" aria-hidden="true"><IconSlot {icon} size={16} /></span>{/if}
    <span class={['ca-navmenu__label', { 'ca-sr-only': icon && !current && nav.labels === 'current' }]}>{label}</span>
    {#if badge !== undefined && badge !== ''}<span class="ca-navmenu__badge" data-tone={badgeTone} aria-hidden={badgeLabel ? 'true' : undefined}>{badge}</span>{#if badgeLabel}<span class="ca-sr-only">, {badgeLabel}</span>{/if}{/if}
    <ChevronDown class="ca-navmenu__chevron" size={14} aria-hidden="true" />
  </button>
<!-- The panel stays in its item: a popover renders where it is declared, and a list holds only list items. -->
<FloatingLayer
  anchor={nav.panelAnchor ?? button}
  {open}
  side="bottom"
  align={nav.panelAnchor ? 'center' : align}
  sideOffset={nav.panelAnchor ? 10 : 6}
  positioning={nav.panelAnchor ? 'js' : undefined}
  bind:ref={panel}
  id="{id}-panel"
  role="group"
  aria-labelledby="{id}-button"
  class="ca-navmenu-panel glass-overlay {panelClass}"
  attrs={{ 'data-columns': columns === undefined ? undefined : String(columns), 'data-switch': nav.switching ? '' : undefined }}
  exclude={() => (button ? [button] : [])}
  onDismiss={(reason) => {
    nav?.set(null);
    // Escape hands focus back to the button; an outside press leaves it where the press put it.
    if (reason === 'escape') button?.focus({ preventScroll: true });
  }}
  onkeydown={onPanelKeydown}
  onpointerenter={() => nav?.keep()}
  onpointerleave={() => nav?.leave()}
>
  {@render children?.()}
</FloatingLayer>
</li>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    :global(.ca-navmenu__trigger) {
      display: inline-flex;
      align-items: center;
      gap: var(--ca-space-1);
      block-size: var(--ca-control-height);
      padding: 0 var(--ca-space-3);
      border: none;
      border-radius: var(--ca-radius-sm);
      background: transparent;
      color: var(--ca-text-primary);
      font: inherit;
      font-size: var(--ca-font-size-body2);
      font-weight: var(--ca-font-weight-medium);
      cursor: pointer;
    }
    :global(.ca-navmenu__trigger:hover),
    :global(.ca-navmenu__trigger[data-state='open']) {
      background: var(--ca-action-hover);
    }
    :global(.ca-navmenu__icon) {
      display: inline-flex;
      flex: none;
    }
    /* The current group in a pill: filled with the brand pair, so the page's section reads at a glance. */
    :global(.ca-navmenu[data-variant='pill'] .ca-navmenu__list > .ca-navmenu__entry > [data-current]) {
      background: var(--ca-brand-fill);
      color: var(--ca-brand-contrast);
    }
    :global(.ca-navmenu__badge) {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex: none;
      min-inline-size: var(--ca-space-4);
      block-size: var(--ca-space-4);
      padding: 0 var(--ca-space-1);
      border-radius: var(--ca-radius-pill);
      background: var(--ca-brand-fill);
      color: var(--ca-brand-contrast);
      font-size: var(--ca-font-size-nano);
      font-weight: var(--ca-font-weight-semibold);
    }
    :global(.ca-navmenu[data-variant='pill'] .ca-navmenu__list > .ca-navmenu__entry > [data-current] .ca-navmenu__badge:not([data-tone])) {
      background: var(--ca-brand-contrast);
      color: var(--ca-brand-fill);
    }
    :global(.ca-navmenu__badge[data-tone='error']) { background: var(--ca-semantic-error-fill); color: var(--ca-semantic-error-contrast); }
    :global(.ca-navmenu__badge[data-tone='warning']) { background: var(--ca-semantic-warning-fill, var(--ca-semantic-warning)); color: var(--ca-semantic-warning-contrast); }
    :global(.ca-navmenu__badge[data-tone='neutral']) { background: var(--ca-text-secondary); color: var(--ca-surface-base); }
    :global(.ca-navmenu__chevron) {
      transition: transform var(--ca-duration-fast) var(--ca-ease-standard);
    }
    :global(.ca-navmenu__trigger[data-state='open'] .ca-navmenu__chevron) {
      transform: rotate(180deg);
    }
    :global(.ca-navmenu-panel) {
      display: flex;
      flex-direction: column;
      min-inline-size: var(--ca-navmenu-panel-min-width, 14rem);
      padding: var(--ca-space-2);
      border-radius: var(--ca-radius-lg);
      animation: ca-navmenu-in var(--ca-enter-fast) var(--ca-ease-decelerate);
    }
    :global(.ca-navmenu-panel[data-state='closed']) {
      animation: ca-navmenu-out var(--ca-enter-fast) var(--ca-ease-standard) both;
    }
    /* Sections in columns: two or more sections default to two columns; `columns` says it outright. */
    :global(.ca-navmenu-panel:where(:has(> .ca-navmenu__section + .ca-navmenu__section))),
    :global(.ca-navmenu-panel[data-columns='2']) {
      display: grid;
      grid-template-columns: repeat(2, minmax(var(--ca-navmenu-section-column-min, 14rem), 1fr));
      gap: var(--ca-space-2) var(--ca-space-4);
      min-inline-size: var(--ca-navmenu-sections-min-width, 30rem);
    }
    :global(.ca-navmenu-panel[data-columns='1']) {
      display: flex;
      flex-direction: column;
      min-inline-size: var(--ca-navmenu-panel-min-width, 14rem);
    }
    /* A group handing over to another: same place, no entrance or exit, only the content changes. */
    :global(.ca-navmenu-panel[data-switch]) {
      animation: none;
    }
    @keyframes ca-navmenu-in {
      from { opacity: 0; transform: translateY(-4px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes ca-navmenu-out {
      from { opacity: 1; transform: translateY(0); }
      to { opacity: 0; transform: translateY(-4px); }
    }
}
</style>
