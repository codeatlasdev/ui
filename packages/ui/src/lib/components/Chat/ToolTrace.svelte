<script lang="ts">
  import { type Snippet, untrack } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { ChevronDown } from '@lucide/svelte';
  import { aiChat } from '../../i18n/groups/aiChat.js';
  import { toolTrace } from '../../i18n/groups/toolTrace.js';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import '../bare-button.css';
  import type { ToolPart } from './chat.js';
  import { TOOL_ICONS } from './tool-icons.js';
  import { type ErrorFrom, reportedState, toolDuration, useToolPhase } from './tool-phase.svelte.js';
  import ToolCallCard from './ToolCallCard.svelte';

  /**
   * ToolTrace: the tool calls of one turn as one collapsed row (the current step, its state, `n of m` and
   * the total time) that opens into a `ToolCallCard` per call. The current step is the running one, else one
   * waiting for approval (the trace then opens), else the first failure, else the last stop, else the last.
   *
   * Usage:
   *   <ToolTrace parts={message.toolParts} label={(part) => names[part.name]} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
    parts: readonly ToolPart[];
    /** Human name of a call. Default: `part.name`. */
    label?: (part: ToolPart) => string | undefined;
    /** As on `ToolCallCard`. */
    errorFrom?: ErrorFrom;
    /** As on `ToolCallCard`. Default 30000. */
    timeoutMs?: number;
    /** The cards are shown. Bindable. */
    open?: boolean;
    /** Rich result of one call. */
    result?: Snippet<[ToolPart]>;
    /** Shown in the card of a call that waits for approval. */
    approval?: Snippet<[ToolPart]>;
    class?: string;
  }
  let { parts, label, errorFrom, timeoutMs = 30_000, open = $bindable(false), result, approval, class: className = '', ...rest }: Props = $props();

  const t = useMessages(aiChat);
  const tt = useMessages(toolTrace);
  const locale = useLocale();
  const uid = $props.id();

  const phases = $derived(parts.map((p) => reportedState(p, errorFrom).phase));
  const current = $derived.by(() => {
    for (const phase of ['running', 'awaiting_approval', 'error'] as const) {
      const i = phases.indexOf(phase);
      if (i >= 0) return i;
    }
    const stopped = phases.lastIndexOf('cancelled');
    return stopped >= 0 ? stopped : parts.length - 1;
  });
  const step = useToolPhase(() => parts[current] ?? { name: '', state: 'done' }, () => errorFrom, () => timeoutMs, () => current);
  const phase = $derived(step.phase);
  const Icon = $derived(TOOL_ICONS[phase]);
  const name = $derived(parts[current] && (label?.(parts[current]) ?? parts[current].name));
  const stateName = $derived(phase === 'cancelled' ? tt().toolTrace.cancelled : t().aiChat.toolCall.state[phase]);
  const text = $derived(t().aiChat.toolCall.changed(name ?? '', stateName));
  const total = $derived(parts.reduce((sum, p) => sum + (p.durationMs ?? 0), 0));

  // A call that waits for an answer must not hide in a collapsed row.
  const waiting = $derived(phases.includes('awaiting_approval'));
  $effect(() => {
    if (waiting) untrack(() => (open = true));
  });
</script>

{#if parts.length > 0}
  <div {...rest} class="ca-tooltrace {className}" data-state={phase}>
    <button type="button" class="ca-tooltrace__summary ca-x-bare-button" aria-expanded={open} aria-controls="{uid}-steps" onclick={() => (open = !open)}>
      <span class="ca-tooltrace__icon" aria-hidden="true"><Icon size={16} stroke-width={2} /></span>
      <span class="ca-tooltrace__current">{text}</span>
      <span class="ca-tooltrace__meta">{tt().toolTrace.step(current + 1, parts.length)}</span>
      {#if total > 0}<span class="ca-tooltrace__meta">{toolDuration(total, locale())}</span>{/if}
      <span class="ca-tooltrace__chevron" aria-hidden="true"><ChevronDown size={14} stroke-width={2} /></span>
    </button>
    <!-- Open, each card speaks for itself. -->
    <span class="ca-sr-only" role="status">{open ? '' : text}</span>
    <ol id="{uid}-steps" class="ca-tooltrace__steps" hidden={!open}>
      {#each parts as part, i (i)}
        {#snippet cardResult()}{@render result?.(part)}{/snippet}
        {#snippet cardApproval()}{@render approval?.(part)}{/snippet}
        <li>
          <ToolCallCard {part} label={label?.(part)} {errorFrom} {timeoutMs} result={result ? cardResult : undefined} approval={approval ? cardApproval : undefined} />
        </li>
      {/each}
    </ol>
  </div>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-tooltrace {
      --ca-tooltrace-accent: var(--ca-text-secondary);
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-2);
      min-inline-size: 0;
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-primary);
    }
    .ca-tooltrace[data-state='running'] { --ca-tooltrace-accent: var(--ca-semantic-info); }
    .ca-tooltrace[data-state='awaiting_approval'] { --ca-tooltrace-accent: var(--ca-semantic-warning); }
    .ca-tooltrace[data-state='done'] { --ca-tooltrace-accent: var(--ca-semantic-success); }
    .ca-tooltrace[data-state='error'] { --ca-tooltrace-accent: var(--ca-semantic-error); }
    .ca-tooltrace__summary {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ca-space-1) var(--ca-space-2);
      min-block-size: var(--ca-space-8);
      padding: var(--ca-space-1-5) var(--ca-space-3);
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      border-radius: var(--ca-radius-md);
      font: inherit;
      text-align: start;
    }
    .ca-tooltrace__summary:hover { background: var(--ca-action-hover); }
    @media (pointer: coarse) { .ca-tooltrace__summary { min-block-size: var(--ca-touch-target); } }
    .ca-tooltrace__icon { display: inline-flex; flex: none; color: var(--ca-tooltrace-accent); }
    .ca-tooltrace__current { flex: 1 1 var(--ca-tooltrace-current-basis, 10rem); min-inline-size: 0; font-weight: var(--ca-font-weight-semibold); overflow-wrap: anywhere; }
    .ca-tooltrace__meta { color: var(--ca-text-secondary); font-size: var(--ca-font-size-caption); font-variant-numeric: tabular-nums; }
    .ca-tooltrace__chevron { display: inline-flex; flex: none; }
    .ca-tooltrace__summary[aria-expanded='true'] .ca-tooltrace__chevron { transform: rotate(180deg); }
    .ca-tooltrace__steps { display: flex; flex-direction: column; gap: var(--ca-space-2); margin: 0; padding: 0; list-style: none; }
    .ca-tooltrace__steps[hidden] { display: none; }
    @media (forced-colors: active) {
      .ca-tooltrace__summary { border-color: CanvasText; }
    }
}
</style>
