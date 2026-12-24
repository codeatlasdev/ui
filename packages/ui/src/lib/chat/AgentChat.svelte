<script lang="ts">
  import { type Snippet, tick } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { History, Plus } from '@lucide/svelte';
  import { keyboardAware } from '../actions/keyboard-aware.js';
  import PromptSuggestions from '../components/Chat/PromptSuggestions.svelte';
  import type { PromptSuggestion } from '../components/Chat/chat.js';
  import Button from '../components/Button/Button.svelte';
  import IconButton from '../components/Button/IconButton.svelte';
  import Skeleton from '../components/Skeleton/Skeleton.svelte';
  import type { SoundProp } from '../utils/sound-bus.js';
  import { agentChat } from '../i18n/groups/agentChat.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import ChatTurnView from './ChatTurn.svelte';
  import './agent-chat.css';
  import ChatBottom from './view/ChatBottom.svelte';
  import { useStatusAnnouncements } from './view/announce.svelte.js';
  import { usePageChat } from './view/presence.svelte.js';
  import { useTurnWindow } from './view/window-of-turns.svelte.js';
  import { dropTarget, useAnswerSound, useSlow } from './view/screen.svelte.js';
  import { findPanel, resultPanel, threadPanel } from './view/parts.js';
  import { sender } from './view/send.js';
  import { useThreadPanel } from './view/thread-panel.svelte.js';
  import { type ChatCommand, searchRows } from './view/text.js';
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
    commands?: ChatCommand[];
    placeholder?: string;
    threads?: 'auto' | 'hidden';
    /** A cue when an answer arrives (needs `@codeatlasdev/ui/sound`). Off by default. */
    sound?: SoundProp;
    /** Shown before the first message, in place of the default greeting. */ welcome?: Snippet;
    /** After the title. */
    header?: Snippet;
    /** Draws one turn in place of the default. */ turn?: Snippet<[ChatTurn, Snippet]>;
    /** Before the composer field. */
    tools?: Snippet;
    /** Under the composer: a disclaimer. */
    footer?: Snippet;
    class?: string;
  }
  let {
    chat, title, suggestions = [], followups, commands = [], placeholder, threads = 'auto', sound,
    welcome, header, turn: custom, tools, footer, class: className = '', ...rest
  }: Props = $props();


  const t = useMessages(agentChat);

  let root = $state<HTMLElement>();
  let log = $state<HTMLElement>();
  let content = $state<HTMLElement>();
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

  usePageChat();
  const slow = useSlow(() => chat.loading && !turns.length);
  useAnswerSound(() => chat, () => sound);
  let bottom = $state<ReturnType<typeof ChatBottom>>();
  const drop = dropTarget(() => chat, (files) => bottom?.add(files));
  let main = $state<HTMLElement>();
  const searchable = $derived(searchRows(turns));
  const shown = useTurnWindow(() => chat.threadId, () => turns.length);
  const visible = $derived(turns.slice(shown.hidden));
  async function jump(key: string | number) {
    shown.reach(turns.findIndex((item) => item.id === key));
    await tick();
    main?.querySelector(`[data-ca-find-key="${key}"]`)?.scrollIntoView({ block: 'nearest' });
  }
  const panel = useThreadPanel(() => hasHistory, () => root);
  $effect(() => {
    if (chat.artifact) resultPanel.load();
  });
  function findKey(e: KeyboardEvent) {
    if (findPanel.current || findPanel.failed || empty || e.key.toLowerCase() !== 'f' || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
    e.preventDefault();
    findPanel.load();
  }
  const place = useReadingPlace(() => chat, () => log, () => content);
  useStatusAnnouncements(() => chat);

  const send = sender(() => chat, () => commands, () => root, () => {
    fresh = chat.threadId;
    place.follow();
  }, () => empty);

  /** After an answer the field takes focus again, except on touch, where the keyboard would cover it. */
  /** A chat that fills the screen has no bar over it: its own header clears the status bar. */
  const touchesTop = (el: HTMLElement) => void el.toggleAttribute('data-top', Math.abs(el.getBoundingClientRect().top) < 1);

  const restoreFocus = () =>
    typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
      ? null
      : root?.querySelector<HTMLTextAreaElement>('.ca-composer__input');
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div {...rest} {...drop} bind:this={root} class={['ca-agent-chat', className]} data-artifact={chat.artifact ? '' : undefined}>
  <div class="ca-agent-chat__frame">
    {#if hasHistory}
      {#if panel.wide && threadPanel.current}<threadPanel.current {chat} wide bind:sheet={panel.sheet} />{:else if !threadPanel.failed}<div class="ca-agent-chat__side" aria-hidden="true"></div>{/if}
    {/if}
    <div bind:this={main} onkeydown={findKey} class="ca-agent-chat__main" data-empty={empty ? '' : undefined} {@attach touchesTop} {@attach keyboardAware()}>
      {#if findPanel.current && !empty}<findPanel.current texts={searchable} container={main} onjump={jump} />{/if}
      {#if title || header || hasHistory}
        <div class="ca-agent-chat__header">
          {#if hasHistory}
            <span class="ca-agent-chat__narrow">
              <IconButton variant="ghost" tone="neutral" aria-label={t().agentChat.conversations} onpointerenter={threadPanel.load} onfocus={threadPanel.load} onclick={panel.show}><History size={20} /></IconButton>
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
            {#if slow.current}<div class="ca-agent-chat__loading"><Skeleton variant="rounded" height="3rem" rows={4} /></div>{/if}
          {:else if empty}
            <div class="ca-agent-chat__welcome">
              {#if welcome}{@render welcome()}{:else}<p class="ca-agent-chat__greeting">{t().agentChat.welcome}</p>{/if}
              {#if suggestions.length}<PromptSuggestions items={suggestions} onpick={(prompt) => send(prompt)} />{/if}
            </div>
          {:else}
            {#if shown.hidden || chat.hasEarlier}
              <Button size="sm" variant="ghost" tone="neutral" onclick={() => (shown.hidden ? place.above(shown.more) : place.earlier())}>{t().agentChat.earlier}</Button>
            {/if}
            {#each visible as item (item.id)}
              {#snippet view()}<ChatTurnView {chat} turn={item} last={item === lastTurn} {restoreFocus} />{/snippet}
              <div data-ca-find-key={item.id} class={['ca-agent-chat__turn', { 'ca-agent-chat__turn--fresh': fresh === chat.threadId && item === lastTurn }]}>
                {#if custom}{@render custom(item, view)}{:else}{@render view()}{/if}
              </div>
            {/each}
          {/if}
        </div>
      </div>

      <ChatBottom bind:this={bottom} {chat} {place} {chips} {commands} {placeholder} onsend={send} {tools} {footer} />
    </div>
    {#if resultPanel.current}<resultPanel.current {chat} total={() => root?.clientWidth ?? 0} />{/if}
  </div>
  {#if hasHistory && !panel.wide && threadPanel.current}
    <threadPanel.current {chat} wide={false} bind:sheet={panel.sheet} />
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
