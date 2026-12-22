<script lang="ts">
  // The actions of a `Screen` in the page's header: one line, and the menu for what it has no room for and for the
  // destructive ones. Internal to Screen; a phone's shell bar has its own (ScreenBar).
  import { untrack, type Snippet } from 'svelte';
  import { Ellipsis } from '@lucide/svelte';
  import { screen } from '../../i18n/groups/screen.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { layoutOverflow, observeOverflow, overflowItems, type MovedItem } from '../../utils/overflow.js';
  import IconButton from '../Button/IconButton.svelte';
  import DropdownMenu from '../DropdownMenu/DropdownMenu.svelte';
  import DropdownMenuItem from '../DropdownMenu/DropdownMenuItem.svelte';
  import DropdownMenuSeparator from '../DropdownMenu/DropdownMenuSeparator.svelte';
  import type { ScreenAction } from './Screen.svelte';
  import ScreenMenuItem from './ScreenMenuItem.svelte';
  const t = useMessages(screen);

  let { secondary, destructive, primary, invoke, button, moved = $bindable() }: {
    secondary: ScreenAction[];
    destructive: ScreenAction[];
    /** Set while the header holds the primary. */
    primary?: ScreenAction;
    invoke: (a: ScreenAction) => void;
    button: Snippet<[ScreenAction, 'filled' | 'outlined' | 'ghost', boolean, boolean]>;
    /** What the row had no room for. */
    moved: MovedItem[];
  } = $props();

  // The row holds the secondaries and the primary; what does not fit goes to the menu (the same mechanics as
  // Toolbar overflow="menu" and the PageShell actions). The menu is always there while there is a destructive action.
  let row = $state<HTMLElement | null>(null);
  const menuAlways = $derived(destructive.length > 0);

  $effect(() => {
    const bar = row;
    if (!bar) {
      moved = [];
      return;
    }
    const always = menuAlways;
    const layout = () => {
      const next = layoutOverflow(bar, {
        trigger: bar.querySelector<HTMLElement>(':scope > .ca-screen__more'),
        pinned: (el) => el.hasAttribute('data-ca-primary'),
        reserveAlways: always,
        previous: untrack(() => moved),
      });
      if (next) moved = next;
      bar.setAttribute('data-ca-measured', '');
    };
    layout();
    // The row is as wide as its items, so it does not resize when the header gains room: watch the header too.
    const stopRow = observeOverflow(bar, () => overflowItems(bar), layout);
    const header = bar.closest('.ca-page-shell__header');
    const ro = new ResizeObserver(layout);
    if (header) ro.observe(header);
    return () => {
      stopRow();
      ro.disconnect();
    };
  });
  $effect(() => () => (moved = []));
</script>

<div bind:this={row} class="ca-screen__actions">
  {#each secondary as a (a.id)}{@render button(a, 'outlined', false, false)}{/each}
  <span class="ca-screen__more" data-always={menuAlways ? '' : undefined}>
    <DropdownMenu align="end">
      {#snippet triggerChild(props)}
        <IconButton {...props} variant="ghost" size="md" aria-label={t().screen.more}><Ellipsis size={16} /></IconButton>
      {/snippet}
      {#each moved as item (item.el)}
        <DropdownMenuItem disabled={item.disabled} onclick={item.activate}>{item.label}</DropdownMenuItem>
      {/each}
      {#if moved.length > 0 && destructive.length > 0}<DropdownMenuSeparator />{/if}
      {#each destructive as a (a.id)}<ScreenMenuItem action={a} variant="destructive" {invoke} />{/each}
    </DropdownMenu>
  </span>
  {#if primary}{@render button(primary, 'filled', true, false)}{/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* The header's actions: one line. Each item keeps its size; what does not fit is hidden (`data-overflowed`) and
       listed in the More menu. Unmeasured (server markup), a phone's row leaves the primary out as hydration will
       (bottom bar below `md`), and `safe` keeps a too-wide line off the clipped start edge (#1749). */
    .ca-screen__actions {
      display: flex;
      flex-wrap: nowrap;
      align-items: center;
      justify-content: safe flex-end;
      gap: var(--ca-space-2);
      flex: 0 1 auto;
      min-width: 0;
    }
    @media (max-width: 899.98px) { .ca-screen__actions:not([data-ca-measured]) > :global(:is([data-ca-primary], [data-ca-answer])) { display: none; } }
    .ca-screen__actions > :global(*) { flex: none; }
    .ca-screen__actions > :global([data-overflowed]),
    .ca-screen__more {
      display: none;
    }
    .ca-screen__more:global([data-shown]),
    .ca-screen__more:global([data-measuring]),
    .ca-screen__more:global([data-always]) {
      display: inline-flex;
    }
}
</style>
