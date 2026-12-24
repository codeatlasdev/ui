<script lang="ts">
  import { type ComponentProps, untrack } from 'svelte';
  import FloatingWindow from '../../../components/FloatingWindow/FloatingWindow.svelte';
  import type { AgentChatController } from '../../types.js';
  import AgentChat from '../../AgentChat.svelte';
  import { markWindow } from '../presence.svelte.js';
  import { useWindowPlace } from '../window.svelte.js';

  /** The open part of `AgentWindow`, loaded on first open. It stays mounted while closed. */
  interface Props extends Omit<ComponentProps<typeof AgentChat>, 'chat' | 'class' | 'title'> {
    chat: AgentChatController;
    title: string;
    open: boolean;
    mode?: 'window' | 'docked' | 'expanded';
    storageKey?: string;
    /** Counts up each time the expand shortcut is pressed. */
    expanding: number;
    onclose: () => void;
  }
  let { chat, title, open, mode = $bindable('window'), storageKey, expanding, onclose, ...rest }: Props = $props();

  markWindow();
  const place = useWindowPlace(untrack(() => mode), untrack(() => storageKey));
  $effect(() => void (mode = place.mode));
  $effect(() => {
    if (open) untrack(() => place.windowMode === 'minimized' && (place.windowMode = 'window'));
  });
  // A large result needs the room.
  $effect(() => {
    if (chat.artifact) untrack(() => (place.windowMode = 'expanded'));
  });
  let seen = untrack(() => expanding);
  $effect(() => {
    if (expanding === seen) return;
    seen = expanding;
    untrack(() => (place.windowMode = place.windowMode === 'expanded' ? 'window' : 'expanded'));
  });
</script>

<FloatingWindow
  {open}
  {title}
  bind:rect={place.rect}
  bind:mode={place.windowMode}
  bind:docked={place.docked}
  dock="push"
  phone="sheet"
  minWidth={320}
  minHeight={360}
  {onclose}
  class="ca-agent-window"
  onkeydown={(e: KeyboardEvent) => {
    if (e.key === 'Escape' && !e.defaultPrevented && place.windowMode === 'window') {
      e.preventDefault();
      onclose();
    }
  }}
>
  <AgentChat {...rest} {chat} />
</FloatingWindow>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    :global(.ca-agent-window .ca-floating__body) { padding: 0; overflow: hidden; }
}
</style>
