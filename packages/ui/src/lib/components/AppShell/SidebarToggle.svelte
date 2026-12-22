<script lang="ts">
  /**
   * The button that folds `SidebarNav` to the rail and opens it again (internal). Each bar has its own, so the one
   * under the focus goes away with its bar: the one that replaces it takes the focus.
   */
  import { untrack } from 'svelte';
  import { PanelLeftClose, PanelLeftOpen } from '@lucide/svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { appShell } from '../../i18n/groups/appShell.js';
  const t = useMessages(appShell);

  let { open = false, handover = $bindable(), onclick }: {
    /** The sidebar is open: the button folds it. */
    open?: boolean;
    /** The focus was in the bar that just went away. */
    handover: boolean;
    onclick: () => void;
  } = $props();

  const label = $derived(open ? t().appShell.closeNavigation : t().appShell.openNavigation);

  function takeFocus(el: HTMLElement) {
    untrack(() => {
      if (handover) el.focus({ preventScroll: true });
      handover = false;
    });
  }
</script>

<button type="button" class={['ca-sidenav__toggle', { 'ca-sidenav__toggle--rail': !open }]} aria-label={label} aria-keyshortcuts="[" title={`${label} ([)`} {onclick} {@attach takeFocus}>
  {#if open}<PanelLeftClose size={16} aria-hidden="true" />{:else}<PanelLeftOpen size={16} aria-hidden="true" />{/if}
</button>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-sidenav__toggle {
      flex: none;
      display: inline-grid;
      place-items: center;
      width: var(--ca-space-8);
      height: var(--ca-space-8);
      margin-inline-start: auto;
      padding: 0;
      border: 0;
      border-radius: var(--ca-radius-md);
      background: transparent;
      color: var(--ca-text-secondary);
      transition: background var(--ca-paint-fast) var(--ca-ease-standard), color var(--ca-paint-fast) var(--ca-ease-standard);
    }
    .ca-sidenav__toggle:hover {
      background: var(--ca-action-hover);
      color: var(--ca-text-primary);
    }
    @media (pointer: coarse) {
      .ca-sidenav__toggle {
        width: var(--ca-touch-target);
        height: var(--ca-touch-target);
      }
    }
    .ca-sidenav__toggle--rail {
      margin: 0 auto var(--ca-space-1);
    }
}
</style>
