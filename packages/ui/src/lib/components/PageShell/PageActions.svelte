<script lang="ts">
  // PageShell's actions row. With a `data-priority="primary"` action, or `maxActions` (#2824), the primary one (else the
  // first filled button, else the first one) never leaves the row and what does not fit, or passes `maxActions`, moves
  // into a More menu (same mechanics as `Toolbar overflow="menu"`). Internal to PageShell; its classes are
  // PageShell's (page-shell.css).
  import { untrack, type Snippet } from 'svelte';
  import { Ellipsis, PanelRight } from '@lucide/svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { pageShell } from '../../i18n/groups/pageShell.js';
  import { devWarn } from '../../utils/dev-warn.js';
  import { mediaBelow } from '../Layout/breakpoints.js';
  import { layoutOverflow, observeOverflow, overflowItems, type MovedItem } from '../../utils/overflow.js';
  import Button from '../Button/Button.svelte';
  import IconButton from '../Button/IconButton.svelte';
  import DropdownMenu from '../DropdownMenu/DropdownMenu.svelte';
  import DropdownMenuItem from '../DropdownMenu/DropdownMenuItem.svelte';
  const t = useMessages(pageShell);

  let { actions, maxActions, compact, toBar, asideLabel, asideOpen = $bindable() }: {
    maxActions?: number;
    actions?: Snippet;
    compact: boolean;
    /** A phone may take them to the shell's bar: not known yet (the server render). */
    toBar?: boolean;
    /** Set while the page's aside is stacked behind a button (`asideStacked="sheet"`): that button's name. */
    asideLabel?: string;
    asideOpen: boolean;
  } = $props();

  let row = $state<HTMLElement | null>(null);
  let collapses = $state(false);
  let moved = $state.raw<MovedItem[]>([]);

  const has = (el: HTMLElement, selector: string) => el.matches(selector) || el.querySelector(selector) !== null;
  /** The one that stays when the others fold. */
  function primaryOf(items: HTMLElement[]) {
    return items.find((el) => has(el, '[data-priority="primary"]')) ?? items.find((el) => has(el, '.ca-btn--filled')) ?? items[0];
  }
  /** Actions that stay beside the primary one: one less on a phone. */
  const others = () => (maxActions === undefined ? undefined : matchMedia(mediaBelow('sm')).matches ? Math.min(1, maxActions) : maxActions);

  $effect(() => {
    if (compact && row && row.querySelectorAll('.ca-btn--filled').length > 1)
      devWarn('page-shell-compact-filled', '<PageShell density="compact"> has more than one filled action: keep one filled action per header, the others ghost or in the More menu.');
  });

  // Whether there is something to fold is read from the DOM, since the snippet is opaque.
  $effect(() => {
    const el = row;
    if (!el) return;
    const sync = () => {
      const items = overflowItems(el);
      const max = others();
      collapses = items.some((i) => has(i, '[data-priority="primary"]')) || (max !== undefined && items.length > max + 1);
    };
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-priority'] });
    return () => mo.disconnect();
  });

  $effect(() => {
    const el = row;
    if (!collapses || !el) {
      moved = [];
      return;
    }
    const layout = () => {
      const primary = primaryOf(overflowItems(el));
      const next = layoutOverflow(el, {
        trigger: el.querySelector<HTMLElement>(':scope > .ca-page-shell__more'),
        // What opens a popup of its own stays: folded, it would open anchored to a hidden button.
        pinned: (i) => i === primary || has(i, '[aria-haspopup]'),
        max: others(),
        previous: untrack(() => moved),
      });
      if (next) moved = next;
    };
    layout();
    // The row is content-sized, so it does not resize when the header gains room: watch the header too.
    const stopRow = observeOverflow(el, () => overflowItems(el), layout);
    const header = el.parentElement;
    const ro = new ResizeObserver(layout);
    if (header) ro.observe(header);
    return () => {
      stopRow();
      ro.disconnect();
    };
  });
</script>

<div bind:this={row} class="ca-page-shell__actions" data-collapse={collapses ? '' : undefined} data-to-bar={toBar ? '' : undefined}>
  {#if asideLabel}
    <Button variant="outlined" size={compact ? 'sm' : 'md'} aria-haspopup="dialog" aria-expanded={asideOpen} onclick={() => (asideOpen = true)}>
      {#snippet leading()}<PanelRight size={16} />{/snippet}
      {asideLabel}
    </Button>
  {/if}
  {@render actions?.()}
  {#if collapses}
    <span class="ca-page-shell__more">
      <DropdownMenu align="end">
        {#snippet triggerChild(props)}
          <IconButton {...props} variant="ghost" size="sm" aria-label={t().pageShell.more}>
            <Ellipsis size={16} />
          </IconButton>
        {/snippet}
        {#each moved as item (item.el)}
          <DropdownMenuItem disabled={item.disabled} onclick={item.activate}>{item.label}</DropdownMenuItem>
        {/each}
      </DropdownMenu>
    </span>
  {/if}
</div>
