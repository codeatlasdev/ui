<script lang="ts">
  import { type Snippet, untrack } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { ChevronDown, ListTree, LoaderCircle, TriangleAlert } from '@lucide/svelte';
  import '../components/bare-button.css';
  import Reasoning from '../components/Chat/Reasoning.svelte';
  import ToolCallCard from '../components/Chat/ToolCallCard.svelte';
  import { toolDuration } from '../components/Chat/tool-phase.svelte.js';
  import { agentChat } from '../i18n/groups/agentChat.js';
  import { agentExtra } from '../i18n/groups/agentExtra.js';
  import { useLocale, useMessages } from '../i18n/state.svelte.js';
  import { toolLabel } from './tools.js';
  import { cardPart } from './view.js';
  import type { ChatTool, ChatTurn, TurnPart } from './types.js';

  /**
   * ChatTrace: the reasoning, named steps, tool calls and subagents of a turn as one collapsed line that
   * says what runs now, else what happened. It opens by itself for a call that waits for approval. A single
   * tool call keeps its own row. Nothing streamed is announced.
   *
   * Usage:
   *   <ChatTrace {turn} live={turn.status === 'running'} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
    turn: ChatTurn;
    /** The turn is still running: the line names the current step. */
    live?: boolean;
    /** The steps are shown. Bindable. */
    open?: boolean;
    /** Labels of the tools. */
    tools?: readonly ChatTool<any, any>[];
    /** The parts shown. Default: the reasoning, tool calls and subagents of the turn. */
    parts?: readonly TurnPart[];
    /** Replaces one step. */
    step?: Snippet<[TurnPart]>;
    class?: string;
  }
  let { turn, live = false, open = $bindable(false), tools = [], parts: given, step, class: className = '', ...rest }: Props = $props();

  const t = useMessages(agentChat);
  const x = useMessages(agentExtra);
  const locale = useLocale();
  const uid = $props.id();

  const find = (name: string) => tools.find((tool) => tool.name === name);
  const parts = $derived(
    (given ?? turn.parts).filter(
      (p) => (p.kind === 'tool' && !find(p.name)?.hidden) || p.kind === 'reasoning' || p.kind === 'subagent'
    )
  );
  const flat = (list: readonly TurnPart[]): TurnPart[] => list.flatMap((p) => (p.kind === 'subagent' ? [p, ...flat(p.parts)] : [p]));
  const all = $derived(flat(parts));
  const waiting = $derived(all.some((p) => p.kind === 'tool' && p.state === 'awaiting_approval'));
  const failed = $derived(all.some((p) => p.kind === 'tool' && p.state === 'error'));
  const single = $derived(parts.length === 1 && parts[0]?.kind === 'tool' && !turn.steps.length);

  const running = $derived.by(() => {
    if (!live) return undefined;
    const call = all.findLast((p) => p.kind === 'tool' && (p.state === 'running' || p.state === 'streaming'));
    if (call?.kind === 'tool') return toolLabel(find(call.name), call.name, false);
    const named = turn.steps.findLast((s) => !s.done);
    if (named) return named.name;
    const agent = all.findLast((p) => p.kind === 'subagent' && p.status === 'running');
    return agent?.kind === 'subagent' ? t().agentChat.subagent(agent.name) : undefined;
  });
  function thought() {
    const ms = all.reduce((sum, p) => sum + (p.kind === 'reasoning' ? (p.durationMs ?? 0) : 0), 0);
    if (!all.some((p) => p.kind === 'reasoning')) return '';
    return ms > 1000 ? x().agentExtra.thought(toolDuration(ms, locale())) : t().agentChat.thought;
  }
  const summary = $derived(
    running
      ? t().agentChat.working(running)
      : [
          thought(),
          t().agentChat.steps(all.filter((p) => p.kind !== 'reasoning').length + turn.steps.length),
          turn.sources?.length ? x().agentExtra.consulted(turn.sources.length) : '',
          // Stored turns and quick ones show no time.
          !live && (turn.durationMs ?? 0) > 1000 ? toolDuration(turn.durationMs as number, locale()) : '',
        ].filter(Boolean).join(' · ')
  );

  $effect(() => {
    if (waiting) untrack(() => (open = true));
  });
</script>

{#snippet row(part: TurnPart)}
  <li>
    {#if step}
      {@render step(part)}
    {:else if part.kind === 'reasoning'}
      <Reasoning streaming={open && live && part === parts.at(-1)} durationMs={(part.durationMs ?? 0) > 1000 ? part.durationMs : undefined}><p class="ca-trace__reasoning">{part.text}</p></Reasoning>
    {:else if part.kind === 'tool'}
      <ToolCallCard variant="line" part={cardPart(part)} label={toolLabel(find(part.name), part.name, part.state === 'done')} timeoutMs={0} />
    {:else if part.kind === 'subagent'}
      <div class="ca-trace__agent" role="group" aria-label={t().agentChat.subagent(part.name)}>
        <p class="ca-trace__agent-name">{t().agentChat.subagent(part.name)}</p>
        <ul class="ca-trace__steps">
          {#each part.parts as inner (inner.id)}
            {#if inner.kind === 'text'}<li><p class="ca-trace__reasoning">{inner.text}</p></li>{:else}{@render row(inner)}{/if}
          {/each}
        </ul>
      </div>
    {/if}
  </li>
{/snippet}

{#if parts.length || (live && turn.steps.length)}
  <div {...rest} class={['ca-trace', className]} data-state={waiting ? 'waiting' : running ? 'running' : failed ? 'error' : 'done'}>
    {#if single}
      <ul class="ca-trace__steps">{#each parts as part (part.id)}{@render row(part)}{/each}</ul>
    {:else}
      <button type="button" class="ca-trace__summary ca-x-bare-button" aria-expanded={open} aria-controls="{uid}-steps" onclick={() => (open = !open)}>
        <span class="ca-trace__icon" aria-hidden="true">
          {#if running}<span class="ca-trace__spin"><LoaderCircle size={16} /></span>{:else if failed}<TriangleAlert size={16} />{:else}<ListTree size={16} />{/if}
        </span>
        <span class="ca-trace__text">{summary}</span>
        <span class="ca-trace__chevron" aria-hidden="true"><ChevronDown size={14} /></span>
      </button>
      <ul id="{uid}-steps" class="ca-trace__steps" hidden={!open}>
        {#each parts as part (part.id)}{@render row(part)}{/each}
      </ul>
    {/if}
  </div>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-trace { --ca-trace-row: var(--ca-space-8); display: flex; flex-direction: column; min-inline-size: 0; font-size: var(--ca-font-size-body2); }
    .ca-trace__summary {
      display: flex;
      align-items: center;
      gap: var(--ca-space-2);
      min-block-size: var(--ca-trace-row);
      color: var(--ca-text-secondary);
      font: inherit;
      text-align: start;
    }
    .ca-trace__summary:hover { color: var(--ca-text-primary); }
    @media (pointer: coarse) { .ca-trace { --ca-trace-row: var(--ca-touch-target); } }
    .ca-trace__icon { display: inline-flex; flex: none; }
    .ca-trace[data-state='error'] .ca-trace__icon { color: var(--ca-semantic-error); }
    .ca-trace__text { min-inline-size: 0; overflow-wrap: anywhere; }
    .ca-trace__chevron { display: inline-flex; flex: none; }
    .ca-trace__summary[aria-expanded='true'] .ca-trace__chevron { transform: rotate(180deg); }
    .ca-trace__spin { display: inline-flex; }
    @media (prefers-reduced-motion: no-preference) {
      .ca-trace__spin { animation: ca-trace-spin calc(var(--ca-duration-slow) * 3) linear infinite; }
    }
    @keyframes ca-trace-spin { to { transform: rotate(360deg); } }
    .ca-trace__steps { display: flex; flex-direction: column; margin: 0; padding: 0; list-style: none; }
    .ca-trace__steps[hidden] { display: none; }
    .ca-trace__agent { display: flex; flex-direction: column; gap: var(--ca-space-2); padding-inline-start: var(--ca-space-3); border-inline-start: var(--ca-border-width) solid var(--ca-outline-default); }
    .ca-trace__agent-name { margin: 0; font-weight: var(--ca-font-weight-semibold); }
    /* Every step is one row of the same height, the thought included. */
    .ca-trace .ca-trace__steps :global(.ca-toolcall__head),
    .ca-trace .ca-trace__steps :global(.ca-reasoning .ca-collapsible__trigger) { min-block-size: var(--ca-trace-row); }
    .ca-trace .ca-trace__steps :global(.ca-reasoning .ca-collapsible__trigger) { padding-block: 0; font-size: inherit; font-weight: var(--ca-font-weight-regular); }
    /* The thought is read like the other rows: indented past the icon column, its chevron beside the word. */
    .ca-trace .ca-trace__steps :global(.ca-reasoning .ca-collapsible__trigger) { gap: var(--ca-space-2); justify-content: flex-start; padding-inline-start: calc(var(--ca-space-4) + var(--ca-space-2)); }
    .ca-trace .ca-trace__steps :global(.ca-reasoning .ca-collapsible__chevron) { margin-inline-start: 0; }
    .ca-trace .ca-trace__steps :global(.ca-reasoning .ca-collapsible__title) { flex: 0 1 auto; }
    .ca-trace .ca-trace__steps :global(.ca-reasoning .ca-collapsible__body) { padding-inline-start: calc(var(--ca-space-4) + var(--ca-space-2)); }
    /* A short name keeps the state and the result toggle on its line, at 320 px too. */
    .ca-trace__steps { --ca-toolcall-names-basis: 6rem; }
    .ca-trace__reasoning { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; color: var(--ca-text-secondary); }
}
</style>
