<script lang="ts">
  import type { Snippet } from 'svelte';
  import { ChevronLeft, ChevronRight, RotateCcw } from '@lucide/svelte';
  import ChatError from '../../components/Chat/ChatError.svelte';
  import MessageFeedback from '../../components/Chat/MessageFeedback.svelte';
  import { toolDuration } from '../../components/Chat/tool-phase.svelte.js';
  import Button from '../../components/Button/Button.svelte';
  import IconButton from '../../components/Button/IconButton.svelte';
  import { agentChat } from '../../i18n/groups/agentChat.js';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import { toolLabel } from '../tools.js';
  import { useUndo } from './undo.svelte.js';
  import type { AgentChatController, ChatTurn, ToolTurnPart } from '../types.js';

  /** What comes after an answer: Undo, how it ended and the actions on it. */
  let { chat, turn, calls, last, actions }: {
    chat: AgentChatController;
    turn: ChatTurn;
    calls: ToolTurnPart[];
    last: boolean;
    actions?: Snippet<[ChatTurn]>;
  } = $props();

  const t = useMessages(agentChat);
  const locale = useLocale();
  const find = (name: string) => chat.options.tools?.find((tool) => tool.name === name);
  const text = $derived(turn.parts.flatMap((p) => (p.kind === 'text' ? [p.text] : [])).join('\n\n'));
  const editable = $derived(!!turn.question && chat.canRegenerate(turn.id));
  const undo = useUndo(() => chat, () => calls);
  const retryAfter = $derived(turn.error?.retryAt ? Math.max(0, (turn.error.retryAt - Date.now()) / 1000) : undefined);
</script>

      {#each calls as call (call.id)}
        {#if undo.outcome[call.id] === 'done'}
          <p class="ca-turn__note">{t().agentChat.undone}</p>
        {:else if undo.open(call.id)}
          <p class="ca-turn__note">
            <Button size="sm" variant="outlined" tone="neutral" onclick={() => undo.run(call.id)}>{t().agentChat.undo}: {toolLabel(find(call.name), call.name, true)}</Button>
            {#if undo.outcome[call.id] === 'failed'}<span role="alert">{t().agentChat.undoFailed}</span>{/if}
          </p>
        {/if}
      {/each}

      {#if turn.status === 'stopped'}
        <p class="ca-turn__note">{t().agentChat.stopped}</p>
      {/if}
      {#if turn.status === 'failed' && turn.error}
        <ChatError
          code={turn.error.code}
          message={turn.error.message}
          id="{turn.id}-{turn.error.code}"
          onretry={last ? () => chat.retry() : undefined}
          {retryAfter}
        />
      {:else if last && turn.status === 'stopped'}
        <div class="ca-turn__row"><Button size="sm" variant="outlined" tone="neutral" onclick={() => chat.retry()}>{t().agentChat.regenerate}</Button></div>
      {/if}

      {#if turn.status !== 'running' && (text || turn.versions)}
        <div class="ca-turn__actions">
          {#if turn.versions && turn.versions.total > 1}
            <span class="ca-turn__versions">
              <IconButton size="sm" variant="ghost" tone="neutral" aria-label={t().agentChat.previous} disabled={turn.versions.current === 1} onclick={() => chat.setVersion(turn.id, (turn.versions?.current ?? 1) - 1)}><ChevronLeft size={14} /></IconButton>
              {t().agentChat.version(turn.versions.current, turn.versions.total)}
              <IconButton size="sm" variant="ghost" tone="neutral" aria-label={t().agentChat.next} disabled={turn.versions.current === turn.versions.total} onclick={() => chat.setVersion(turn.id, (turn.versions?.current ?? 1) + 1)}><ChevronRight size={14} /></IconButton>
            </span>
          {/if}
          {#if text && turn.status !== 'waiting'}
            <MessageFeedback value={turn.rating ?? null} copy={text} onchange={(value) => chat.rate(turn.id, value)} />
          {/if}
          {#if editable && turn.status === 'done'}
            <IconButton size="sm" variant="ghost" tone="neutral" aria-label={t().agentChat.regenerate} onclick={() => chat.regenerate(turn.id)}><RotateCcw size={14} /></IconButton>
          {/if}
          {#if (turn.durationMs ?? 0) > 1000 && last}<span class="ca-turn__time">{toolDuration(turn.durationMs as number, locale())}</span>{/if}
          {#if actions}{@render actions(turn)}{/if}
        </div>
      {/if}
