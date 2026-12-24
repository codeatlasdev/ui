<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { History, Plus } from '@lucide/svelte';
  import { keyboardAware } from '../actions/keyboard-aware.svelte.js';
  import ChatThreadList from '../components/Chat/ChatThreadList.svelte';
  import PromptSuggestions from '../components/Chat/PromptSuggestions.svelte';
  import type { PromptSuggestion } from '../components/Chat/chat.js';
  import Button from '../components/Button/Button.svelte';
  import IconButton from '../components/Button/IconButton.svelte';
  import Sheet from '../components/Sheet/Sheet.svelte';
  import Spinner from '../components/Spinner/Spinner.svelte';
  import { agentChat } from '../i18n/groups/agentChat.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import ChatTurnView from './ChatTurn.svelte';
  import './agent-chat.css';
  import ChatBottom from './view/ChatBottom.svelte';
  import ResultPanel from './view/ResultPanel.svelte';
  import { useStatusAnnouncements } from './view/announce.svelte.js';
  import { useReadingPlace } from './view/scroll.svelte.js';
  import type { AgentChatController, ChatTurn } from './types.js';

  /**
   * AgentChat: the ready chat screen over `createAgentChat`: welcome and suggestions, the log, approvals,
   * the composer (queues while an answer streams) and, with `history`, the conversations (a column when wide,
   * a sheet when narrow). It fills its parent. A new question goes to the top and the answer grows below; the
   * log follows the end only while the reader is there.
   *
   * Usage:
   *   <AgentChat {chat} title="Support" suggestions={[{ label: 'Latest order', prompt: 'Show my latest order' }]} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'title'> {
    chat: AgentChatController;
    title?: string;
    suggestions?: PromptSuggestion[];
    /** Chips after a finished answer, at most 3. */
    followups?: (turn: ChatTurn) => PromptSuggestion[];
    /** Slash commands: `/name rest` sends `expand(rest)`. */
    commands?: { name: string; description: string; expand: (rest: string) => string | Promise<string> }[];
    placeholder?: string;
    threads?: 'auto' | 'hidden';
    welcome?: Snippet;
    /** After the title. */
    header?: Snippet;
    turn?: Snippet<[ChatTurn, Snippet]>;
    /** Before the composer field. */
    tools?: Snippet;
    /** Under the composer: a disclaimer. */
    footer?: Snippet;
    class?: string;
  }
  let {
    chat, title, suggestions = [], followups, commands = [], placeholder, threads = 'auto',
    welcome, header, turn: custom, tools, footer, class: className = '', ...rest
  }: Props = $props();


  const t = useMessages(agentChat);

  let root = $state<HTMLElement>();
  let log = $state<HTMLElement>();
  let content = $state<HTMLElement>();
  let sheet = $state(false);
  /** The height of the log, so a new question can sit at its top. */
  let height = $state(0);
  /** The thread a question was just sent to: its last turn fills the log. */
  let fresh = $state<string>();

  const turns = $derived(chat.turns);
  const lastTurn = $derived(turns.at(-1));
  const empty = $derived(!turns.length && !chat.loading);
  const hasHistory = $derived(threads === 'auto' && !!chat.options.history);
  const chips = $derived(
    lastTurn?.status === 'done' && !chat.pending.length && followups ? followups(lastTurn).slice(0, 3) : []
  );

  const place = useReadingPlace(() => chat, () => log, () => content);
  useStatusAnnouncements(() => chat);

  function send(text: string, attached: File[] = []) {
    const match = /^\/(\S+)\s*([\s\S]*)$/.exec(text);
    const command = match && commands.find((c) => c.name === match[1]);
    const go = (value: string) => {
      const taken = chat.send({ text: value, files: attached });
      if (taken) {
        fresh = chat.threadId;
        place.follow();
      }
      return taken;
    };
    if (!command) return go(text);
    return Promise.resolve(command.expand(match[2] ?? '')).then(go);
  }

  /** After an answer the field takes focus again, except on touch, where the keyboard would cover it. */
  const restoreFocus = () =>
    typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
      ? null
      : root?.querySelector<HTMLTextAreaElement>('.ca-composer__input');

  async function openThread(id: string) {
    sheet = false;
    await chat.openThread(id);
  }
</script>

{#snippet list()}
  <ChatThreadList
    threads={chat.threads}
    activeId={chat.threadId}
    running={chat.running}
    lockOthers={false}
    searchable
    height="100%"
    onselect={openThread}
    onnew={() => { sheet = false; chat.newThread(); }}
    onrename={chat.options.history?.rename ? (id, name) => void chat.renameThread(id, name) : undefined}
    ondelete={chat.options.history?.remove ? (id) => void chat.removeThread(id) : undefined}
  />
{/snippet}

<div {...rest} bind:this={root} class={['ca-agent-chat', className]} data-artifact={chat.artifact ? '' : undefined}>
  <div class="ca-agent-chat__frame">
    {#if hasHistory}
      <nav class="ca-agent-chat__side" aria-label={t().agentChat.conversations}>{@render list()}</nav>
    {/if}
    <div class="ca-agent-chat__main" {@attach keyboardAware()}>
      {#if title || header || hasHistory}
        <div class="ca-agent-chat__header">
          {#if hasHistory}
            <span class="ca-agent-chat__narrow">
              <IconButton variant="ghost" tone="neutral" aria-label={t().agentChat.conversations} onclick={() => (sheet = true)}><History size={20} /></IconButton>
            </span>
          {/if}
          {#if title}<h2 class="ca-agent-chat__title">{title}</h2>{:else}<span class="ca-agent-chat__title"></span>{/if}
          {#if header}{@render header()}{/if}
          {#if !empty}
            <IconButton variant="ghost" tone="neutral" aria-label={t().agentChat.newChat} onclick={() => chat.newThread()}><Plus size={20} /></IconButton>
          {/if}
        </div>
      {/if}

      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div bind:this={log} bind:clientHeight={height} class="ca-agent-chat__log" role="log" aria-live="off" aria-label={t().agentChat.conversation} tabindex="0" onscroll={place.onscroll} style="--ca-agent-chat-log-height:{height}px">
        <div bind:this={content} class="ca-agent-chat__column">
          {#if chat.historyError === 'load'}<p class="ca-agent-chat__note">{t().agentChat.loadFailed}</p>{/if}
          {#if chat.loading && !turns.length}
            <div class="ca-agent-chat__loading"><Spinner /></div>
          {:else if empty}
            <div class="ca-agent-chat__welcome">
              {#if welcome}{@render welcome()}{:else}<p class="ca-agent-chat__greeting">{t().agentChat.welcome}</p>{/if}
              {#if suggestions.length}<PromptSuggestions items={suggestions} onpick={(prompt) => send(prompt)} />{/if}
            </div>
          {:else}
            {#if chat.hasEarlier}
              <Button size="sm" variant="ghost" tone="neutral" onclick={place.earlier}>{t().agentChat.earlier}</Button>
            {/if}
            {#each turns as item (item.id)}
              {#snippet view()}<ChatTurnView {chat} turn={item} last={item === lastTurn} {restoreFocus} />{/snippet}
              <div class={['ca-agent-chat__turn', { 'ca-agent-chat__turn--fresh': fresh === chat.threadId && item === lastTurn }]}>
                {#if custom}{@render custom(item, view)}{:else}{@render view()}{/if}
              </div>
            {/each}
          {/if}
        </div>
      </div>

      <ChatBottom {chat} {place} {chips} {commands} {placeholder} onsend={send} {tools} {footer} />
    </div>
    <ResultPanel {chat} total={() => root?.clientWidth ?? 0} />
  </div>
  {#if hasHistory}
    <Sheet bind:open={sheet} title={t().agentChat.conversations}>{@render list()}</Sheet>
  {/if}
</div>

<svelte:window
  onkeydown={(e) => {
    if (e.key === 'Escape' && !e.defaultPrevented && chat.artifact && root?.contains(document.activeElement)) {
      e.preventDefault();
      chat.closeArtifact();
    }
  }}
/>
