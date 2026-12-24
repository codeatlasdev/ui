<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import type { Snippet } from 'svelte';
  import { ChevronDown } from '@lucide/svelte';
  import { toolTrace } from '../../i18n/groups/toolTrace.js';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import { aiChat } from '../../i18n/groups/aiChat.js';
  import type { ToolPart } from './chat.js';
  import { TOOL_ICONS } from './tool-icons.js';
  import { toolDuration, useToolPhase } from './tool-phase.svelte.js';
  const t = useMessages(aiChat);
  const tt = useMessages(toolTrace);
  const locale = useLocale();

  /**
   * ToolCallCard: one tool call of an assistant turn, as a card that says what it is doing: waiting,
   * running, waiting for approval, done, failed or stopped (`cancelled`, never an error). The state is the icon, the colour and the name of the
   * group, and a polite status says each change once. The result (JSON, or your own `result` snippet:
   * an image, a card) folds behind a "Show result" button, capped at 8 lines.
   *
   * A call that is still `pending` or `running` after `timeoutMs` (30 s) becomes an error, so nothing
   * spins forever. A tool that reports its failure inside a successful output (`{ error: "x" }`) is
   * read with `errorFrom`, so the card does not show a check for it.
   *
   * Usage:
   *   <ToolCallCard part={part} label="Connect WhatsApp" errorFrom={(o) => o?.error ?? null} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'part' | 'class' | 'role' | 'aria-label'> {
    part: ToolPart;
    /** Human name of the tool. Default: `part.name`. */
    label?: string;
    /** Reads a failure out of a finished output: the message, or `null` when the output is fine. */
    errorFrom?: (output: unknown) => string | null | undefined;
    /** Milliseconds a pending or running call may take before it fails. `0` never times out. Default 30000. */
    timeoutMs?: number;
    /** The result is shown. Bindable. */
    open?: boolean;
    /** Rich result (an image, a card) shown instead of the JSON of the output. */
    result?: Snippet;
    /** Shown while the call waits for approval: an `ApprovalCard`. */
    approval?: Snippet;
    /** `line`: a quiet line of a trace, with no box. @default 'card' */
    variant?: 'card' | 'line';
    class?: string;
  }
  let {
    part,
    label,
    errorFrom,
    timeoutMs = 30_000,
    open = $bindable(false),
    result,
    approval,
    variant = 'card',
    class: className = '',
    ...rest
  }: Props = $props();

  const run = useToolPhase(() => part, () => errorFrom, () => timeoutMs);
  const phase = $derived(run.phase);
  const message = $derived.by(() => {
    if (run.expired) return t().aiChat.toolCall.noResponse;
    if (phase === 'cancelled') return undefined;
    return run.reported ?? part.errorText ?? (phase === 'error' ? t().aiChat.toolCall.failed : undefined);
  });
  const name = $derived(label ?? part.name);
  const stateName = $derived(phase === 'cancelled' ? tt().toolTrace.cancelled : t().aiChat.toolCall.state[phase]);
  const hasResult = $derived((phase === 'done' || phase === 'error') && (!!result || (part.output !== undefined && part.output !== null)));
  const json = $derived(
    typeof part.output === 'string' ? part.output : JSON.stringify(part.output, null, 2)
  );

  const uid = $props.id();
  const Icon = $derived(TOOL_ICONS[phase]);
</script>

<div {...rest} class={['ca-toolcall', `ca-toolcall--${phase}`, className, { 'ca-toolcall--line': variant === 'line' }]} role="group" aria-label={t().aiChat.toolCall.changed(name, stateName)} data-state={phase}>
  <div class="ca-toolcall__head">
    <span class="ca-toolcall__icon" aria-hidden="true">
      <span class={phase === 'running' ? 'ca-toolcall__spin' : 'ca-toolcall__still'}><Icon size={16} stroke-width={2} /></span>
    </span>
    <span class="ca-toolcall__names">
      <span class="ca-toolcall__label">{name}</span>
      {#if label && label !== part.name}<code class="ca-toolcall__tech">{part.name}</code>{/if}
    </span>
    <span class="ca-toolcall__state">{stateName}</span>
    {#if part.durationMs !== undefined}<span class="ca-toolcall__time">{toolDuration(part.durationMs, locale())}</span>{/if}
    {#if hasResult}
      <button
        type="button"
        class="ca-toolcall__toggle"
        aria-expanded={open}
        aria-controls="{uid}-result"
        onclick={() => (open = !open)}
      >
        {open ? t().aiChat.toolCall.hideResult : t().aiChat.toolCall.showResult}
        <ChevronDown size={14} stroke-width={2} aria-hidden="true" />
      </button>
    {/if}
  </div>
  <span class="ca-sr-only" role="status" aria-live="polite">{t().aiChat.toolCall.changed(name, stateName)}</span>
  {#if message}<p class="ca-toolcall__error">{message}</p>{/if}
  {#if phase === 'awaiting_approval' && approval}<div class="ca-toolcall__approval">{@render approval()}</div>{/if}
  {#if hasResult}
    <div id="{uid}-result" class="ca-toolcall__result" hidden={!open}>
      {#if result}
        {@render result()}
      {:else}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <pre class="ca-toolcall__output" role="region" tabindex="0" aria-label={`${name}: ${t().aiChat.toolCall.result}`}>{json}</pre>
      {/if}
    </div>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-toolcall {
      --ca-toolcall-accent: var(--ca-text-secondary);
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-2);
      padding: var(--ca-space-2-5) var(--ca-space-3);
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      border-radius: var(--ca-radius-md);
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-primary);
    }
    /* One line of a trace: status is the icon and the word. */
    .ca-toolcall--line { gap: var(--ca-space-1); padding: 0; border: 0; border-radius: 0; }
    .ca-toolcall--line .ca-toolcall__label { font-weight: var(--ca-font-weight-regular); }
    .ca-toolcall--line .ca-toolcall__tech { display: none; }
    .ca-toolcall--running { --ca-toolcall-accent: var(--ca-semantic-info); }
    .ca-toolcall--awaiting_approval { --ca-toolcall-accent: var(--ca-semantic-warning); }
    .ca-toolcall--done { --ca-toolcall-accent: var(--ca-semantic-success); }
    .ca-toolcall--error { --ca-toolcall-accent: var(--ca-semantic-error); }

    /* The name keeps at least 10rem: in a narrow column the state and the result toggle move to a second row
       instead of squeezing the name into a column of a few letters. */
    .ca-toolcall__head { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ca-space-1) var(--ca-space-2); min-inline-size: 0; }
    .ca-toolcall__icon { display: inline-flex; flex: none; color: var(--ca-toolcall-accent); }
    .ca-toolcall__names { display: flex; flex: 1 1 var(--ca-toolcall-names-basis, 10rem); flex-wrap: wrap; align-items: baseline; gap: var(--ca-space-0-5) var(--ca-space-2); min-inline-size: 0; }
    .ca-toolcall__label { font-weight: var(--ca-font-weight-semibold); overflow-wrap: anywhere; }
    .ca-toolcall__tech { color: var(--ca-text-secondary); font-family: var(--ca-font-mono); font-size: var(--ca-font-size-caption); overflow-wrap: anywhere; }
    .ca-toolcall__state, .ca-toolcall__time { flex: none; color: var(--ca-text-secondary); font-size: var(--ca-font-size-caption); }

    .ca-toolcall__toggle {
      display: inline-flex;
      flex: none;
      align-items: center;
      gap: var(--ca-space-1);
      min-block-size: var(--ca-space-8);
      padding: 0 var(--ca-space-2);
      border: 0;
      border-radius: var(--ca-radius-sm);
      background: transparent;
      color: var(--ca-text-secondary);
      font: inherit;
    }
    .ca-toolcall__toggle:hover { background: var(--ca-action-hover); }
    .ca-toolcall__toggle[aria-expanded='true'] :global(svg) { transform: rotate(180deg); }
    @media (pointer: coarse) { .ca-toolcall__toggle { min-block-size: var(--ca-touch-target); } }

    .ca-toolcall__error { margin: 0; color: var(--ca-semantic-error); overflow-wrap: anywhere; }
    .ca-toolcall__output {
      margin: 0;
      padding: var(--ca-space-2);
      box-sizing: border-box;
      max-block-size: calc(8lh + 2 * var(--ca-space-2));
      overflow: auto;
      border-radius: var(--ca-radius-sm);
      background: var(--ca-action-hover);
      font-family: var(--ca-font-mono);
      font-size: var(--ca-font-size-caption);
      line-height: var(--ca-line-height-relaxed);
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }

    .ca-toolcall__spin,
    .ca-toolcall__still { display: inline-flex; }
    .ca-toolcall__spin { animation: ca-toolcall-spin var(--ca-duration-spin) linear infinite; }
    @keyframes ca-toolcall-spin { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) {
      .ca-toolcall__spin { animation: none; }
    }
    @media (forced-colors: active) {
      .ca-toolcall { border-color: CanvasText; }
    }
}
</style>
