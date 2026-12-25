<script lang="ts">
  import type { Snippet } from 'svelte';
  import { ArrowDown, ArrowUp, Pin, X } from '@lucide/svelte';
  import { admitFiles } from '../../components/FileUpload/files.js';
  import type { FileRejection } from '../../components/Chat/composer.js';
  import { agentExtra } from '../../i18n/groups/agentExtra.js';
  import { announce } from '../../utils/announce.js';
  import MessageComposer from '../../components/Chat/MessageComposer.svelte';
  import PromptSuggestions from '../../components/Chat/PromptSuggestions.svelte';
  import type { PromptSuggestion } from '../../components/Chat/chat.js';
  import type { ComposerTrigger } from '../../components/Chat/composer.js';
  import Button from '../../components/Button/Button.svelte';
  import { agentChat } from '../../i18n/groups/agentChat.js';
  import { fixedBar } from '../../stores/bar-insets.svelte.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { busy } from './text.js';
  import type { AgentChatController } from '../types.js';

  /** Under the log: jump to latest, follow-ups, context chips and the composer. */
  interface Props {
    chat: AgentChatController;
    place: { following: boolean; unseen: number; pastStart: boolean; toEnd: () => void; toStart: () => void };
    chips: PromptSuggestion[];
    commands: { name: string; description: string; expand: (rest: string) => string | Promise<string> }[];
    placeholder?: string;
    onsend: (text: string, files?: File[]) => unknown;
    tools?: Snippet;
    footer?: Snippet;
  }
  let { chat, place, chips, commands, placeholder, onsend, tools, footer }: Props = $props();

  const t = useMessages(agentChat);
  const x = useMessages(agentExtra);
  let refused = $state<string[]>([]);

  function reject(list: FileRejection[]) {
    const m = x().agentExtra;
    const why = { type: m.refusedType, size: m.refusedSize, check: m.refusedType, count: m.refusedCount };
    refused = list.map((r) => why[r.reason](r.file.name));
  }
  /** Files dropped on the chat, under the same limits as the composer's. */
  export function add(list: File[]) {
    const { accepted, rejected } = admitFiles(list, { accept: attachments?.accept, maxSize: attachments?.maxSize, limits: { count: attachments?.maxFiles }, taken: files.length });
    files = [...files, ...accepted];
    reject(rejected);
    if (refused.length) announce(refused.join(' '), 'assertive');
  }
  let draft = $state('');
  let files = $state<File[]>([]);
  // Files stay out of any other conversation: the next person has another one.
  $effect.pre(() => {
    void chat.threadId;
    files = [];
    refused = [];
  });
  const running = $derived(busy(chat.status));
  const attachments = $derived(chat.options.attachments);
  const triggers = $derived<ComposerTrigger[]>(
    commands.length
      ? [{
          char: '/',
          label: t().agentChat.commands,
          items: (query) => commands.filter((c) => c.name.startsWith(query.toLowerCase())).map((c) => ({ id: c.name, label: c.name, hint: c.description })),
        }]
      : []
  );
  /** A chip ending in an ellipsis fills the field instead of sending. */
  const pick = (prompt: string) => (prompt.endsWith('…') ? (draft = prompt.slice(0, -1)) : onsend(prompt));
</script>

<!-- The jump button and the composer are one bottom bar: nothing floats over either (#2613). -->
<div class="ca-agent-chat__bottom" {@attach fixedBar('bottom', { reserve: false })}>
  {#if chat.turns.length && (!place.following || place.pastStart)}
    <span class="ca-agent-chat__jump">
      {#if place.pastStart}
        <Button size="sm" variant="outlined" tone="neutral" onclick={place.toStart}>
          {#snippet leading()}<ArrowUp size={16} aria-hidden="true" />{/snippet}
          {x().agentExtra.jumpStart}
        </Button>
      {/if}
      {#if !place.following}
      <Button size="sm" variant="outlined" tone="neutral" onclick={place.toEnd}>
        {#snippet leading()}<ArrowDown size={16} aria-hidden="true" />{/snippet}
        {t().agentChat.jump}{place.unseen ? ` (${place.unseen})` : ''}
      </Button>
      {/if}
    </span>
  {/if}
  {#each refused as line (line)}<p class="ca-agent-chat__note">{line}</p>{/each}
  {#if chat.historyError === 'save'}<p class="ca-agent-chat__note">{t().agentChat.saveFailed}</p>{/if}
  {#if chips.length}<PromptSuggestions items={chips} onpick={pick} />{/if}
  {#if chat.contextItems.length}
    <ul class="ca-agent-chat__context" aria-label={t().agentChat.context}>
      {#each chat.contextItems as item (item.id)}
        <li class="ca-agent-chat__chip">
          <span>{item.label}</span>
          {#if item.page}
            <button type="button" class="ca-layer-close" aria-label={x().agentExtra.pin(item.label)} onclick={() => chat.attach({ id: `pinned:${item.value}`, label: item.label, value: item.value })}><Pin size={14} aria-hidden="true" /></button>
          {/if}
          <button type="button" class="ca-layer-close" aria-label={t().agentChat.removeContext(item.label)} onclick={() => chat.detach(item.id)}><X size={14} aria-hidden="true" /></button>
        </li>
      {/each}
    </ul>
  {/if}
  <MessageComposer
    bind:value={draft}
    bind:files
    draftKey="agent:{chat.threadId}"
    placeholder={placeholder ?? t().agentChat.placeholder}
    streaming={running}
    allowSendWhileStreaming
    onstop={() => chat.stop()}
    onsend={(text, sent) => {
      refused = [];
      return onsend(text, sent);
    }}
    onfilesrejected={reject}
    {triggers}
    attach={!!attachments}
    accept={attachments?.accept}
    maxFiles={attachments?.maxFiles}
    maxSize={attachments?.maxSize}
    keyboardAware={false}
    leading={tools}
  />
  {#if footer}<div class="ca-agent-chat__footer">{@render footer()}</div>{/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-agent-chat__bottom { position: relative; display: flex; flex-direction: column; gap: var(--ca-space-2); box-sizing: border-box; inline-size: 100%; max-inline-size: var(--ca-chat-width, 46rem); margin-inline: auto; padding-block-end: max(var(--ca-space-1), var(--ca-safe-bottom, env(safe-area-inset-bottom))); }
    .ca-agent-chat__jump { display: flex; justify-content: center; }
    .ca-agent-chat__bottom > :global(.ca-suggestions) { padding-inline: var(--ca-space-3); }
    .ca-agent-chat__note { margin: 0; color: var(--ca-text-secondary); font-size: var(--ca-font-size-caption); text-align: center; }
    .ca-agent-chat__context { display: flex; flex-wrap: wrap; gap: var(--ca-space-2); margin: 0; padding: 0 var(--ca-space-3); list-style: none; }
    .ca-agent-chat__chip { display: flex; align-items: center; gap: var(--ca-space-1); padding-inline-start: var(--ca-space-3); border: var(--ca-border-width) solid var(--ca-outline-default); border-radius: var(--ca-radius-pill); font-size: var(--ca-font-size-caption); }
    .ca-agent-chat__footer { padding-inline: var(--ca-space-3); color: var(--ca-text-secondary); font-size: var(--ca-font-size-caption); text-align: center; }
}
</style>
