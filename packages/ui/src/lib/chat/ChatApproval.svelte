<script lang="ts">
  import ApprovalCard from '../components/Chat/ApprovalCard.svelte';
  import Button from '../components/Button/Button.svelte';
  import NumberField from '../components/NumberField/NumberField.svelte';
  import TextField from '../components/TextField/TextField.svelte';
  import { toolDuration } from '../components/Chat/tool-phase.svelte.js';
  import { agentChat } from '../i18n/groups/agentChat.js';
  import { agentExtra } from '../i18n/groups/agentExtra.js';
  import { fieldsOf } from './view/fields.js';
  import { usePreview } from './view/preview.svelte.js';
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
  const x = useMessages(agentExtra);
  const locale = useLocale();
  const ask = $derived(request.request);
  const values = $derived(
    Object.fromEntries(Object.entries((request.input ?? {}) as Record<string, unknown>))
  );
  let edited = $state<Record<string, string | number>>({});
  let refused = $state(0);
  let now = $state(Date.now());
  const expired = $derived(request.expired || (ask.expiresAt !== undefined && ask.expiresAt <= now));
  const left = $derived(ask.expiresAt === undefined ? undefined : Math.max(0, ask.expiresAt - now));

  $effect(() => {
    if (ask.expiresAt === undefined) return;
    const timer = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(timer);
  });

  const fields = $derived(fieldsOf(chat, request));
  /** The arguments with the edits, each in the type it had. Undefined when nothing was edited. */
  function input() {
    const changed = Object.entries(edited);
    if (!changed.length) return undefined;
    const next = { ...values };
    for (const [key, value] of changed)
      next[key] = typeof values[key] === 'boolean' ? value === 'true' : value;
    return next;
  }
  const preview = usePreview(() => chat, () => request, () => ({ ...values, ...input() }));
  const changes = $derived(preview.changes ?? ask.changes);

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
    approveDisabled={expired || preview.status !== 'ready'}
    approveDisabledReason={expired ? t().agentChat.expired : preview.status === 'failed' ? x().agentExtra.previewFailed : x().agentExtra.previewing}
    {restoreFocus}
    onapprove={() => decide(true)}
    ondeny={() => decide(false)}
  >
    {#if changes?.length}
      <dl class="ca-chat-approval__changes">
        {#each changes as change (change.label)}
          <div>
            <dt>{change.label}</dt>
            <dd>
              {#if change.before !== undefined}
                <span class="ca-sr-only">{x().agentExtra.from}</span>
                <del>{change.before}</del>
                <span aria-hidden="true">→</span>
                <span class="ca-sr-only">{x().agentExtra.to}</span>
              {/if}
              <ins>{change.after}</ins>
            </dd>
          </div>
        {/each}
      </dl>
    {/if}
    {#if fields.length && answered === 'pending' && !expired}
      <div class="ca-chat-approval__edit">
        {#each fields as field (field.key)}
          {#if typeof values[field.key] === 'number'}
            <NumberField
              label={field.label}
              value={Number(edited[field.key] ?? values[field.key])}
              format={field.currency ? { style: 'currency', currency: field.currency } : undefined}
              locale={locale()}
              nullable={false}
              steppers={false}
              onchange={(value) => value !== null && (edited[field.key] = value)}
            />
          {:else}
            <TextField
              label={field.label}
              value={String(edited[field.key] ?? values[field.key] ?? '')}
              oninput={(value) => (edited[field.key] = value)}
            />
          {/if}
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
    .ca-chat-approval__changes dd { font-variant-numeric: tabular-nums; display: flex; flex-wrap: wrap; gap: var(--ca-space-1-5); margin: 0; overflow-wrap: anywhere; }
    .ca-chat-approval__changes del { color: var(--ca-text-secondary); }
    .ca-chat-approval__changes ins { font-variant-numeric: tabular-nums; text-decoration: none; font-weight: var(--ca-font-weight-semibold); }
    .ca-chat-approval__edit { display: grid; gap: var(--ca-space-2); }
    .ca-chat-approval__note { margin: 0; color: var(--ca-text-secondary); }
}
</style>
