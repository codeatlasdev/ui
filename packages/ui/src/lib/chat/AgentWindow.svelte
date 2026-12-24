<script lang="ts">
  import type { ComponentProps, Snippet } from 'svelte';
  import { ariaShortcut, shortcutLabel } from '../components/DisplayOptions/shortcut.js';
  import { agentLauncher } from '../i18n/groups/agentLauncher.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import { fabSlots, useFabSlot } from '../stores/fab-slot.svelte.js';
  import { type AgentRequest, onAgentRequest, subject } from './ask.js';
  import type AgentChat from './AgentChat.svelte';
  import type { AgentChatController } from './types.js';
  import { useLauncherBadge } from './view/badge.svelte.js';
  import { windowKey } from './view/keys.js';
  import { pageChats } from './view/presence.svelte.js';
  import type WindowBody from './view/lazy/WindowBody.svelte';

  /**
   * AgentWindow: a corner button that opens `AgentChat` in a `FloatingWindow` over any screen (a full screen
   * sheet on a phone, dockable to a side). Only the button loads with the page; the chat loads when the
   * pointer or focus reaches it. A run goes on while it is closed, and the button says that an answer is
   * ready, an approval waits or it failed. `openAgent()` opens it from anywhere; `Alt+Shift+J` asks about
   * the selection or the focused `askContext` element, `Alt+Shift+M` expands, `F6` moves between page and
   * window. It hides while a full page `AgentChat` is on screen.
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

  const t = useMessages(agentLauncher);
  const name = $derived(label ?? t().agentLauncher.assistant);
  const hidden = $derived(pageChats.count > 0);
  const badge = useLauncherBadge(() => chat, () => open);

  // Before claiming a corner: whoever was there first keeps it.
  const side = fabSlots.taken('right') ? 'left' : 'right';
  useFabSlot(side);

  let button = $state<HTMLButtonElement>();
  let Body = $state.raw<typeof WindowBody>();
  let failed = $state(false);
  let expanding = $state(0);
  let page: HTMLElement | null = null;

  function load() {
    if (Body) return;
    failed = false;
    import('./view/lazy/WindowBody.svelte').then((m) => (Body = m.default), () => (failed = true));
  }
  $effect(() => {
    if (open) load();
  });

  const focusChat = () => document.querySelector<HTMLElement>('.ca-agent-window .ca-composer__input')?.focus();
  function show() {
    badge.clear();
    open = true;
    load();
  }
  function hide() {
    open = false;
    queueMicrotask(() => button?.focus());
  }

  function request({ prompt, context }: AgentRequest) {
    for (const item of [context ?? []].flat()) chat.attach(item);
    show();
    if (prompt) chat.send(prompt);
    else requestAnimationFrame(focusChat);
  }
  $effect(() => onAgentRequest(request));

  /** Never over a modal of the page. */
  const blocked = () => !open && !!document.querySelector('dialog:modal');

  function onkeydown(e: KeyboardEvent) {
    const key = windowKey(e, shortcut);
    if (!key || hidden || blocked()) return;
    if (key === 'switch') {
      if (!open) return;
      e.preventDefault();
      const inside = document.activeElement?.closest('.ca-agent-window');
      if (inside) page?.focus();
      else {
        page = document.activeElement as HTMLElement | null;
        focusChat();
      }
      return;
    }
    e.preventDefault();
    if (key === 'ask') request({ context: subject() });
    else if (key === 'expand') {
      if (open) expanding++;
      else show();
    } else if (open) hide();
    else show();
  }
</script>

<svelte:window {onkeydown} />

{#if !open && !hidden}
  <button
    bind:this={button}
    type="button"
    class={['ca-agent-launcher', className]}
    data-side={side}
    aria-label="{t().agentLauncher.open}: {name}{badge.kind ? `. ${t().agentLauncher[badge.kind]}` : ''}"
    aria-keyshortcuts={shortcut ? ariaShortcut(shortcut) : undefined}
    title={shortcut ? `${name} (${shortcutLabel(shortcut)})` : name}
    onpointerenter={load}
    onfocus={load}
    onclick={show}
  >
    {#if launcher}
      {@render launcher()}
    {:else}
      <!-- lucide `message-circle`, drawn here: the icon wrapper would weigh more than the launcher. -->
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719" /></svg>
    {/if}
    {#if badge.kind}<span class="ca-agent-launcher__badge" data-kind={badge.kind} aria-hidden="true">{badge.kind === 'done' ? '✓' : '!'}</span>{/if}
  </button>
{/if}

{#if Body && !hidden}
  <Body {...rest} {chat} title={name} {open} {storageKey} {expanding} bind:mode onclose={hide} />
{:else if open && failed}
  <p class="ca-agent-launcher__failed" role="alert">{t().agentLauncher.failed}</p>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-agent-launcher {
      position: fixed;
      z-index: var(--ca-z-drawer);
      inset-block-end: calc(max(var(--ca-float-bottom, 0px), var(--ca-shell-inset-bottom, var(--ca-safe-bottom, env(safe-area-inset-bottom)))) + var(--ca-space-4));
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
    .ca-agent-launcher__failed {
      position: fixed;
      inset-block-end: calc(var(--ca-space-16) + var(--ca-space-4));
      inset-inline-end: var(--ca-space-4);
      z-index: var(--ca-z-drawer);
      margin: 0;
      padding: var(--ca-space-3);
      border-radius: var(--ca-radius-md);
      background: var(--ca-surface-raised);
      box-shadow: var(--ca-sheet-shadow);
    }
    @media (forced-colors: active) {
      .ca-agent-launcher { border: var(--ca-border-width) solid CanvasText; }
    }
}
</style>
