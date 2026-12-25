<script lang="ts" module>
  /** Only one answer popover at a time. */
  let closeOpen: (() => void) | undefined;
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Sparkles } from '@lucide/svelte';
  import Button from '../components/Button/Button.svelte';
  import Popover from '../components/Popover/Popover.svelte';
  import { agentChat } from '../i18n/groups/agentChat.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import ChatTurnView from './ChatTurn.svelte';
  import type { AgentChatController, ContextItem } from './types.js';

  /**
   * AskAgent: "explain this" beside a number or a card: a short answer in a popover (a sheet on a phone), in a
   * thread of its own. A running turn is never interrupted: then the question is queued in the open chat.
   *
   * Usage:
   *   <AskAgent {chat} label="Explain" prompt="Why did sales change?" context={{ id: 'sales', label: 'Sales', value: '1.2M' }} />
   */
  let { chat, prompt, context, label, onexpand, trigger }: {
    chat: AgentChatController;
    prompt: string;
    context?: ContextItem;
    label?: string;
    /** Open the chat here, for example your `AgentWindow`. Shows "Continue in chat". */
    onexpand?: () => void;
    /** Your own button that opens the question, in place of the default. */ trigger?: Snippet;
  } = $props();

  const t = useMessages(agentChat);
  const name = $derived(label ?? t().agentChat.ask);
  let open = $state(false);
  let thread = $state<string>();
  const turns = $derived(thread ? chat.turnsOf(thread) : []);

  let anchor = $state<HTMLElement>();
  const close = () => {
    open = false;
    toggled(false);
  };
  // The element asked about is marked until its answer starts, 90 s at most.
  let marked = $state(false);
  $effect(() => {
    if (turns.some((turn) => turn.parts.length || turn.status === 'failed')) marked = false;
  });
  $effect(() => {
    const target = anchor?.closest<HTMLElement>('[data-ca-context]');
    if (!marked || !target) return;
    target.setAttribute('data-ca-asking', '');
    const timer = setTimeout(() => (marked = false), 90_000);
    return () => {
      clearTimeout(timer);
      target.removeAttribute('data-ca-asking');
    };
  });

  function toggled(next: boolean) {
    if (!next) {
      marked = false;
      if (thread) chat.stopThread(thread);
      return;
    }
    if (closeOpen !== close) closeOpen?.();
    closeOpen = close;
    const input = { text: prompt, context: context ? [context] : [] };
    if (chat.status === 'submitted' || chat.status === 'streaming') {
      chat.send(input);
      open = false;
      onexpand?.();
      return;
    }
    // Asking the same thing again shows the answer already there.
    if (!thread || !turns.some((turn) => turn.status === 'done' && turn.question?.content === prompt)) {
      thread = chat.ask(input);
      marked = true;
    }
  }

  async function expand() {
    const id = thread;
    open = false;
    if (id && turns.length) await chat.openThread(id);
    onexpand?.();
  }
</script>

<span bind:this={anchor} class="ca-ask-agent-anchor">
<Popover bind:open onOpenChange={toggled} mobile="sheet" title={name} label={name}>
  {#snippet triggerChild(props)}
    <Button {...props} size="sm" variant="ghost" tone="neutral">
      {#snippet leading()}<Sparkles size={14} aria-hidden="true" />{/snippet}
      {#if trigger}{@render trigger()}{:else}{name}{/if}
    </Button>
  {/snippet}
  {#snippet children()}
    <div class="ca-ask-agent">
      {#each turns as turn (turn.id)}
        <ChatTurnView {chat} {turn} last />
      {/each}
      {#if onexpand}
        <Button size="sm" variant="outlined" tone="neutral" onclick={expand}>{t().agentChat.continue}</Button>
      {/if}
    </div>
  {/snippet}
</Popover>
</span>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-ask-agent-anchor { display: contents; }
    :global([data-ca-asking]) { outline: var(--ca-border-width-strong) dashed var(--ca-brand-main); outline-offset: var(--ca-space-0-5); }
    .ca-ask-agent {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-3);
      max-inline-size: var(--ca-ask-agent-max-width, 22rem);
      max-block-size: var(--ca-ask-agent-max-height, 40vh);
      overflow-y: auto;
    }
}
</style>
