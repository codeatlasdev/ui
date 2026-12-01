<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { onMount } from 'svelte';
  import { Ban, Check, TriangleAlert } from '@lucide/svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { aiChat } from '../../i18n/groups/aiChat.js';
  import Button from '../Button/Button.svelte';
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
   * Usage:
   *   <ApprovalCard summary="Send this message to Ana" risk="send" details={[{ label: 'To', value: 'Ana' }]}
   *     onapprove={run} ondeny={(r) => addToolResult(r)} restoreFocus={() => composer} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'autofocus' | 'class' | 'role' | 'aria-labelledby' | 'tabindex'> {
    /** One sentence: what will happen. */
    summary: string;
    details?: { label: string; value: string }[];
    risk?: ToolRisk;
    /** `pending` asks; `approved` and `denied` show the outcome and drop the buttons. */
    state?: 'pending' | 'approved' | 'denied';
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
      {#each details as d (d.label)}
        <div><dt>{d.label}</dt><dd>{d.value}</dd></div>
      {/each}
    </dl>
  {/if}
  {#if status === 'pending'}
    <div class="ca-approval__actions">
      <Button size="sm" tone={risk === 'delete' ? 'danger' : 'brand'} disabled={decided} onclick={() => decide(() => { if (gate && callId) gate.approve(callId); onapprove?.(); })}>{t().aiChat.approval.approve}</Button>
      <Button size="sm" variant="outlined" tone="neutral" disabled={decided} onclick={() => decide(() => { if (gate && callId) gate.deny(callId); ondeny?.({ denied: true }); })}>{t().aiChat.approval.deny}</Button>
    </div>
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
    .ca-approval__details dt { color: var(--ca-text-secondary); min-inline-size: 5rem; }
    .ca-approval__details dd { margin: 0; overflow-wrap: anywhere; }
    .ca-approval__actions { display: flex; flex-wrap: wrap; gap: var(--ca-space-2); }
    .ca-approval__outcome { display: flex; align-items: center; gap: var(--ca-space-1-5); margin: 0; color: var(--ca-text-secondary); }
    .ca-approval[data-outcome='partial'] .ca-approval__outcome { color: var(--ca-text-primary); }
    .ca-approval__failed { margin: 0; padding-inline-start: var(--ca-space-5); color: var(--ca-semantic-error); }
}
</style>
