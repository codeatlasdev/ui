<script lang="ts">
  import { type ComponentProps, type Snippet, untrack } from 'svelte';
  import { MessageCircle } from '@lucide/svelte';
  import FloatingWindow from '../components/FloatingWindow/FloatingWindow.svelte';
  import { ariaShortcut, shortcutLabel } from '../components/DisplayOptions/shortcut.js';
  import Spinner from '../components/Spinner/Spinner.svelte';
  import { agentChat } from '../i18n/groups/agentChat.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import { fabSlots, useFabSlot } from '../stores/fab-slot.svelte.js';
  import type AgentChat from './AgentChat.svelte';
  import { useLauncherBadge } from './view/badge.svelte.js';
  import { useWindowPlace } from './view/window.svelte.js';
  import type { AgentChatController } from './types.js';

  /**
   * AgentWindow: a corner button that opens `AgentChat` in a `FloatingWindow` over any screen (a full screen
   * sheet on a phone, dockable to a side). A run goes on while it is closed; the button then says that an
   * answer is ready, an approval waits or it failed. The chat screen loads on first open.
   *
   * Usage:
   *   <AgentWindow {chat} label="Assistant" shortcut="mod+j" />
   */
  interface Props extends Omit<ComponentProps<typeof AgentChat>, 'chat' | 'class' | 'title'> {
    chat: AgentChatController;
    /** Title of the window and name of the button. */
    label?: string;
    open?: boolean;
    mode?: 'window' | 'docked' | 'expanded';
    /** For example `mod+j`. Toggles the window. */
    shortcut?: string;
    /** Remember position and mode under this key. */
    storageKey?: string;
    /** Content of the button. */
    launcher?: Snippet;
    class?: string;
  }
  let {
    chat, label, open = $bindable(false), mode = $bindable('window'), shortcut, storageKey, launcher, class: className = '', ...rest
  }: Props = $props();

  const t = useMessages(agentChat);
  const name = $derived(label ?? t().agentChat.assistant);

  // Before claiming a corner: whoever was there first keeps it.
  const side = fabSlots.taken('right') ? 'left' : 'right';
  useFabSlot(side);

  let button = $state<HTMLButtonElement>();
  let Screen = $state.raw<typeof AgentChat>();
  let failedLoad = $state(false);
  const place = useWindowPlace(untrack(() => mode), untrack(() => storageKey));
  $effect(() => void (mode = place.mode));
  const badge = useLauncherBadge(() => chat, () => open);

  $effect(() => {
    if (!open || Screen) return;
    failedLoad = false;
    import('./AgentChat.svelte').then((m) => (Screen = m.default), () => (failedLoad = true));
  });

  // A large result needs the room.
  $effect(() => {
    if (chat.artifact) untrack(() => (place.windowMode = 'expanded'));
  });

  function show() {
    badge.clear();
    if (place.windowMode === 'minimized') place.windowMode = 'window';
    open = true;
  }
  function hide() {
    open = false;
    queueMicrotask(() => button?.focus());
  }

  function onkeydown(e: KeyboardEvent) {
    if (!shortcut || e.defaultPrevented || e.repeat) return;
    const parts = shortcut.toLowerCase().split('+');
    const key = parts.pop();
    const mac = /Mac|iPhone|iPad/.test(navigator.platform);
    const mod = parts.includes('mod');
    if (e.key.toLowerCase() !== key || e.shiftKey !== parts.includes('shift') || e.altKey !== parts.includes('alt')) return;
    if (e.metaKey !== (mod && mac) || e.ctrlKey !== (parts.includes('ctrl') || (mod && !mac))) return;
    // Without a modifier it must not eat typing.
    if (!mod && !parts.includes('ctrl') && (e.target as Element).closest?.('input, textarea, [contenteditable]')) return;
    // Never over a modal of the page.
    if (!open && document.querySelector('dialog:modal')) return;
    e.preventDefault();
    if (open) hide();
    else show();
  }
</script>

<svelte:window {onkeydown} />

{#if !open}
  <button
    bind:this={button}
    type="button"
    class={['ca-agent-launcher', className]}
    data-side={side}
    aria-label={badge.kind ? `${t().agentChat.open}: ${name}. ${t().agentChat.badge[badge.kind]}` : `${t().agentChat.open}: ${name}`}
    aria-keyshortcuts={shortcut ? ariaShortcut(shortcut) : undefined}
    title={shortcut ? `${name} (${shortcutLabel(shortcut)})` : name}
    onclick={show}
  >
    {#if launcher}{@render launcher()}{:else}<MessageCircle size={24} aria-hidden="true" />{/if}
    {#if badge.kind}<span class="ca-agent-launcher__badge" data-kind={badge.kind} aria-hidden="true">{badge.kind === 'done' ? '✓' : '!'}</span>{/if}
  </button>
{/if}

<FloatingWindow
  {open}
  title={name}
  bind:rect={place.rect}
  bind:mode={place.windowMode}
  bind:docked={place.docked}
  dock="push"
  phone="sheet"
  minWidth={320}
  minHeight={360}
  onclose={hide}
  class="ca-agent-window"
  onkeydown={(e: KeyboardEvent) => {
    if (e.key === 'Escape' && !e.defaultPrevented && place.windowMode === 'window') {
      e.preventDefault();
      hide();
    }
  }}
>
  {#if Screen}
    <Screen {...rest} {chat} />
  {:else if failedLoad}
    <p role="alert">{chat.error?.message ?? t().agentChat.loadFailed}</p>
  {:else}
    <Spinner />
  {/if}
</FloatingWindow>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-agent-launcher {
      position: fixed;
      z-index: var(--ca-z-drawer);
      inset-block-end: calc(var(--ca-shell-inset-bottom, var(--ca-safe-bottom, env(safe-area-inset-bottom))) + var(--ca-space-4));
      display: grid;
      place-items: center;
      inline-size: var(--ca-agent-launcher-size, 3.5rem);
      block-size: var(--ca-agent-launcher-size, 3.5rem);
      padding: 0;
      border: 0;
      border-radius: var(--ca-radius-pill);
      background: var(--ca-brand-fill);
      color: var(--ca-brand-contrast);
      box-shadow: var(--ca-sheet-shadow);
      cursor: pointer;
    }
    .ca-agent-launcher[data-side='right'] { inset-inline-end: calc(var(--ca-space-4) + var(--ca-dock-right, 0px)); }
    .ca-agent-launcher[data-side='left'] { inset-inline-start: calc(var(--ca-space-4) + var(--ca-dock-left, 0px)); }
    .ca-agent-launcher__badge {
      position: absolute;
      inset-block-start: 0;
      inset-inline-end: 0;
      display: grid;
      place-items: center;
      inline-size: var(--ca-space-5);
      block-size: var(--ca-space-5);
      border-radius: var(--ca-radius-pill);
      background: var(--ca-surface-raised);
      color: var(--ca-text-primary);
      box-shadow: inset 0 0 0 var(--ca-border-width) var(--ca-outline-default);
      font-size: var(--ca-font-size-caption);
      font-weight: var(--ca-font-weight-semibold);
    }
    :global(.ca-agent-window .ca-floating__body) { padding: 0; overflow: hidden; }
    @media (forced-colors: active) {
      .ca-agent-launcher { border: var(--ca-border-width) solid CanvasText; }
    }
}
</style>
