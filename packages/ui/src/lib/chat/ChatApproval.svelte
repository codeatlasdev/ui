<script lang="ts">
  import ApprovalCard from '../components/Chat/ApprovalCard.svelte';
  import Button from '../components/Button/Button.svelte';
  import TextField from '../components/TextField/TextField.svelte';
  import { toolDuration } from '../components/Chat/tool-phase.svelte.js';
  import { agentChat } from '../i18n/groups/agentChat.js';
  import { useLocale, useMessages } from '../i18n/state.svelte.js';
  import type { AgentChatController, PendingDecision } from './types.js';

  /**
   * ChatApproval: one pending decision of the runtime as an `ApprovalCard`, with the changes, the editable
   * arguments and the deadline. An expired request cannot be approved.
   */
  let { chat, request, restoreFocus }: {
    chat: AgentChatController;
    request: PendingDecision;
    restoreFocus?: () => HTMLElement | null | undefined;
  } = $props();

  const t = useMessages(agentChat);
  const locale = useLocale();
  const ask = $derived(request.request);
  const values = $derived(
    Object.fromEntries(Object.entries((request.input ?? {}) as Record<string, unknown>))
  );
  let edited = $state<Record<string, string>>({});
  let refused = $state(0);
  let now = $state(Date.now());
  const expired = $derived(request.expired || (ask.expiresAt !== undefined && ask.expiresAt <= now));
  const left = $derived(ask.expiresAt === undefined ? undefined : Math.max(0, ask.expiresAt - now));

  $effect(() => {
    if (ask.expiresAt === undefined) return;
    const timer = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(timer);
  });

  /** The arguments with the edits, each in the type it had. Undefined when nothing was edited. */
  function input() {
    const changed = Object.entries(edited);
    if (!changed.length) return undefined;
    const next = { ...values };
    for (const [key, text] of changed) next[key] = typeof values[key] === 'number' && text.trim() !== '' && !Number.isNaN(Number(text)) ? Number(text) : typeof values[key] === 'boolean' ? text === 'true' : text;
    return next;
  }

  function decide(approved: boolean) {
    // A refused answer draws a fresh card, so it can be given again.
    if (!chat.decide(request.id, { approved, input: approved ? input() : undefined })) refused++;
  }

  const answered = $derived(request.decision ? (request.decision.approved ? 'approved' : 'denied') : 'pending');
</script>

{#key refused}
  <ApprovalCard
    summary={ask.summary}
    risk={ask.risk}
    state={answered}
    autofocus={false}
    approveDisabled={expired}
    approveDisabledReason={t().agentChat.expired}
    {restoreFocus}
    onapprove={() => decide(true)}
    ondeny={() => decide(false)}
  >
    {#if ask.changes?.length}
      <dl class="ca-chat-approval__changes">
        {#each ask.changes as change (change.label)}
          <div>
            <dt>{change.label}</dt>
            <dd>{#if change.before !== undefined}<del><span class="ca-sr-only">{t().agentChat.before}: </span>{change.before}</del> → {/if}{change.after}</dd>
          </div>
        {/each}
      </dl>
    {/if}
    {#if ask.editable?.length && answered === 'pending' && !expired}
      <div class="ca-chat-approval__edit">
        {#each ask.editable as key (key)}
          <TextField
            label={key}
            value={edited[key] ?? String(values[key] ?? '')}
            oninput={(value) => (edited[key] = value)}
          />
        {/each}
      </div>
    {/if}
    {#if refused}<p class="ca-chat-approval__note" role="alert">{t().agentChat.invalid}</p>{/if}
    {#if expired && answered === 'pending'}
      <p class="ca-chat-approval__note">{t().agentChat.expired}</p>
      <Button size="sm" variant="ghost" tone="neutral" onclick={() => decide(false)}>{t().agentChat.dismiss}</Button>
    {:else if left !== undefined && answered === 'pending'}
      <p class="ca-chat-approval__note">{t().agentChat.expiresIn(toolDuration(left, locale()))}</p>
    {/if}
  </ApprovalCard>
{/key}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-chat-approval__changes { display: grid; gap: var(--ca-space-1); margin: 0; }
    .ca-chat-approval__changes > div { display: flex; flex-wrap: wrap; gap: var(--ca-space-0-5) var(--ca-space-2); }
    .ca-chat-approval__changes dt { color: var(--ca-text-secondary); }
    .ca-chat-approval__changes dd { margin: 0; overflow-wrap: anywhere; }
    .ca-chat-approval__edit { display: grid; gap: var(--ca-space-2); }
    .ca-chat-approval__note { margin: 0; color: var(--ca-text-secondary); }
}
</style>
