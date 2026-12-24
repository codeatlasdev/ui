<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { onMount, type Snippet } from 'svelte';
  import { Ban, Check, TriangleAlert } from '@lucide/svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { aiChat } from '../../i18n/groups/aiChat.js';
  import { announce } from '../../utils/announce.js';
  import Button from '../Button/Button.svelte';
  import Spinner from '../Spinner/Spinner.svelte';
  import RiskBadge from './RiskBadge.svelte';
  import type { ApprovalGate } from './approval-gate.js';
  import type { ToolDenied, ToolRisk } from './chat.js';
  const t = useMessages(aiChat);

  /**
   * ApprovalCard: asks before an action with consequences runs. It says what will happen (`summary`,
   * `details` as label and value pairs: recipient, text, affected number) and how risky it is (`risk`:
   * reads, changes, sends to others, deletes). Approve and Deny each answer once; Deny hands the model
   * `{ denied: true }` through `ondeny`, so nothing runs. Hold the tool call back until `onapprove`.
   *
   * Focus moves to the card when it appears (`autofocus`) and, once decided, to the element
   * `restoreFocus` returns (the composer). After the run, pass `state="approved"` with `failed` to list
   * the items that did not go through: a partial failure is never drawn as a success.
   *
   * `children` (a change preview, an edit form) goes between the details and the buttons. A proposal that
   * is no longer valid takes `approveDisabled`: Approve and the `gate` refuse, Deny still works. While the
   * approved action runs, pass `state="running"`.
   *
   * Usage:
   *   <ApprovalCard summary="Send this message to Ana" risk="send" details={[{ label: 'To', value: 'Ana' }]}
   *     onapprove={run} ondeny={(r) => addToolResult(r)} restoreFocus={() => composer} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'autofocus' | 'class' | 'role' | 'aria-labelledby' | 'tabindex'> {
    /** One sentence: what will happen. */
    summary: string;
    details?: { label: string; value: string }[];
    risk?: ToolRisk;
    /** `pending` asks; `running` shows progress; `approved` and `denied` show the outcome. Only `pending` has buttons. */
    state?: 'pending' | 'running' | 'approved' | 'denied';
    /** Drawn between the details and the buttons, in every state. */
    children?: Snippet;
    /** The proposal can no longer be approved: the button and the `gate` refuse it. */
    approveDisabled?: boolean;
    /** Why: shown under the content, and the button keeps focus and says it (as `Button` `disabledReason`). */
    approveDisabledReason?: string;
    /** Items that failed after an approved run, one line each. */
    failed?: string[];
    onapprove?: () => void;
    ondeny?: (result: ToolDenied) => void;
    /** An approval gate (`createApprovalGate`) and the id of the tool call it holds: Approve and Deny answer it, so `gate.run(callId, execute)` runs the tool or resolves `{ denied: true }`. */
    gate?: ApprovalGate;
    callId?: string;
    /** Move focus to the card when it appears. Default true. */
    autofocus?: boolean;
    /** Where focus goes once the user decides: the composer. */
    restoreFocus?: () => HTMLElement | null | undefined;
    class?: string;
  }
  let {
    summary,
    details = [],
    risk,
    state: status = 'pending',
    failed = [],
    children,
    approveDisabled = false,
    approveDisabledReason,
    onapprove,
    ondeny,
    gate,
    callId,
    autofocus: focusOnMount = true,
    restoreFocus,
    class: className = '',
    ...rest
  }: Props = $props();

  const uid = $props.id();
  let root = $state<HTMLElement>();
  let decided = $state(false);
  const partial = $derived(status === 'approved' && failed.length > 0);
  const outcome = $derived(partial ? 'partial' : status);

  $effect(() => {
    if (approveDisabled && gate && callId) return gate.hold?.(callId);
  });
  $effect(() => {
    if (status === 'running') announce(t().aiChat.toolCall.changed(summary, t().aiChat.toolCall.state.running));
  });

  onMount(() => {
    if (focusOnMount && status === 'pending') root?.focus();
  });

  function decide(run: () => void) {
    if (decided) return;
    decided = true;
    run();
    restoreFocus?.()?.focus();
  }
</script>

<div {...rest} bind:this={root} class="ca-approval ca-approval--{risk ?? 'none'} {className}" role="group" aria-labelledby="{uid}-summary" tabindex="-1" data-outcome={outcome}>
  <div class="ca-approval__head">
    <p id="{uid}-summary" class="ca-approval__summary">{summary}</p>
    {#if risk}<RiskBadge {risk} />{/if}
  </div>
  {#if details.length > 0}
    <dl class="ca-approval__details">
      {#each details as d}
        <div><dt>{d.label}</dt><dd>{d.value}</dd></div>
      {/each}
    </dl>
  {/if}
  {@render children?.()}
  {#if status === 'pending'}
    {#if approveDisabled && approveDisabledReason}<p class="ca-approval__reason">{approveDisabledReason}</p>{/if}
    <div class="ca-approval__actions">
      <Button size="sm" tone={risk === 'delete' ? 'danger' : 'brand'} disabled={decided || approveDisabled} disabledReason={approveDisabled && !decided ? approveDisabledReason : undefined} onclick={() => decide(() => { if (gate && callId) gate.approve(callId); onapprove?.(); })}>{t().aiChat.approval.approve}</Button>
      <Button size="sm" variant="outlined" tone="neutral" disabled={decided} onclick={() => decide(() => { if (gate && callId) gate.deny(callId); ondeny?.({ denied: true }); })}>{t().aiChat.approval.deny}</Button>
    </div>
  {:else if status === 'running'}
    <p class="ca-approval__outcome">
      <Spinner size={16} role="presentation" aria-hidden="true" />{t().aiChat.toolCall.state.running}
    </p>
  {:else}
    <p class="ca-approval__outcome">
      {#if partial}
        <TriangleAlert size={16} stroke-width={2} aria-hidden="true" />{t().aiChat.approval.approvedWithFailures(failed.length)}
      {:else if status === 'approved'}
        <Check size={16} stroke-width={2} aria-hidden="true" />{t().aiChat.approval.approved}
      {:else}
        <Ban size={16} stroke-width={2} aria-hidden="true" />{t().aiChat.approval.denied}
      {/if}
    </p>
    {#if partial}
      <ul class="ca-approval__failed">
        {#each failed as item (item)}<li>{item}</li>{/each}
      </ul>
    {/if}
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-approval {
      container-type: inline-size;
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-2-5);
      padding: var(--ca-space-3) var(--ca-space-4);
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      border-radius: var(--ca-radius-md);
      color: var(--ca-text-primary);
      font-size: var(--ca-font-size-body2);
    }
    .ca-approval[data-outcome='partial'] { border-color: var(--ca-semantic-warning); }
    .ca-approval__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ca-space-2); }
    .ca-approval__summary { margin: 0; font-weight: var(--ca-font-weight-semibold); overflow-wrap: anywhere; }
    .ca-approval__details { display: grid; gap: var(--ca-space-1); margin: 0; }
    .ca-approval__details > div { display: flex; flex-wrap: wrap; gap: var(--ca-space-0-5) var(--ca-space-2); }
    .ca-approval__details dt { color: var(--ca-text-secondary); min-inline-size: var(--ca-approval-details-min-width, 5rem); }
    .ca-approval__details dd { margin: 0; overflow-wrap: anywhere; }
    .ca-approval__actions { display: flex; flex-wrap: wrap; gap: var(--ca-space-2); }
    /* In a narrow card each answer is a full width target, the main one first. */
    @container (max-width: 26rem) {
      .ca-approval__actions { flex-direction: column; align-items: stretch; }
      .ca-approval__actions > :global(*) { min-block-size: var(--ca-touch-target); }
    }
    .ca-approval__reason { margin: 0; color: var(--ca-text-secondary); }
    .ca-approval__outcome { display: flex; align-items: center; gap: var(--ca-space-1-5); margin: 0; color: var(--ca-text-secondary); }
    .ca-approval[data-outcome='partial'] .ca-approval__outcome { color: var(--ca-text-primary); }
    .ca-approval__failed { margin: 0; padding-inline-start: var(--ca-space-5); color: var(--ca-semantic-error); }
}
</style>
