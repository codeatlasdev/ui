<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import ToolCallCard from '../components/Chat/ToolCallCard.svelte';
  import { agentChat } from '../i18n/groups/agentChat.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import ChatApproval from './ChatApproval.svelte';
  import ChatTrace from './ChatTrace.svelte';
  import { toolLabel } from './tools.js';
  import { cardPart } from './view.js';
  import '../components/bare-button.css';
  import './chat-turn.css';
  import ChatOutcome from './view/ChatOutcome.svelte';
  import ChatQuestion from './view/ChatQuestion.svelte';
  import ChatQueued from './view/ChatQueued.svelte';
  import ChatWait from './view/ChatWait.svelte';
  import AnswerText from './view/AnswerText.svelte';
  import TurnSources from './view/TurnSources.svelte';
  import { tick } from 'svelte';
  import type { AgentChatController, ChatTurn, ToolTurnPart, TurnPart } from './types.js';

  /**
   * ChatTurn: one question and what answered it: the trace, the text, tool views, approvals, how it ended and
   * the actions (copy, rate, answer again, edit, versions). It only reads `chat` and calls it.
   *
   * Usage:
   *   {#each chat.turns as turn (turn.id)}<ChatTurn {chat} {turn} last={turn === chat.turns.at(-1)} />{/each}
   */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class'> {
    chat: AgentChatController;
    turn: ChatTurn;
    /** The newest turn: its actions always show, and its text is still growing while it runs. */
    last?: boolean;
    /** What the person asked. */ question?: Snippet<[ChatTurn, Snippet]>;
    /** What the agent answered. */ answer?: Snippet<[ChatTurn, Snippet]>;
    /** Extra buttons beside copy and rating. */
    actions?: Snippet<[ChatTurn]>;
    /** Where focus goes after a decision: the composer. */
    restoreFocus?: () => HTMLElement | null | undefined;
    class?: string;
  }
  let { chat, turn, last = false, question: ask, answer: reply, actions, restoreFocus, class: className = '', ...rest }: Props = $props();

  const t = useMessages(agentChat);
  const uid = $props.id();

  const tools = $derived(chat.options.tools ?? []);
  const find = (name: string) => tools.find((tool) => tool.name === name);
  const running = $derived(turn.status === 'running');
  const flat = (parts: readonly TurnPart[]): TurnPart[] => parts.flatMap((p) => (p.kind === 'subagent' ? [p, ...flat(p.parts)] : [p]));
  const calls = $derived(flat(turn.parts).filter((p): p is ToolTurnPart => p.kind === 'tool'));
  const hasView = (p: TurnPart) => p.kind === 'tool' && !!find(p.name)?.view;
  const traced = $derived(turn.parts.filter((p) => !hasView(p)));
  const body = $derived(turn.parts.filter((p) => p.kind === 'text' || (p.kind === 'activity' && p.activityType !== 'sources') || hasView(p)));
  const pending = $derived(chat.pending.filter((p) => (p.toolCallId ? calls.some((c) => c.id === p.toolCallId) : last)));
  const thinking = $derived(running && !turn.parts.length && !turn.steps.length);

  const idPrefix = $derived(`src-${turn.id}`);
  let allSources = $state(false);
  /** A chip beyond the third row opens the whole list, then goes to its row. */
  async function cite(n: number) {
    if (n <= 3 || allSources) return;
    allSources = true;
    await tick();
    document.getElementById(`${idPrefix}-source-${n}`)?.scrollIntoView({ block: 'nearest' });
  }
  const open = (artifact: Parameters<AgentChatController['openArtifact']>[0]) => chat.openArtifact(artifact);
</script>

{#snippet answerBody()}
  {#if traced.length || turn.steps.length}<ChatTrace {turn} parts={traced} live={running} {tools} />{/if}
  {#each body as part, i (part.id)}
    {#if part.kind === 'text'}
      <AnswerText text={part.text} live={running && i === body.length - 1} sources={turn.sources} {idPrefix} oncite={cite} />
    {:else if part.kind === 'activity'}
      {@const View = chat.options.activities && Object.hasOwn(chat.options.activities, part.activityType) ? chat.options.activities[part.activityType] : undefined}
      {#if View}<View content={part.content} />{/if}
    {:else if part.kind === 'tool'}
      {@const View = find(part.name)?.view}
      {#if View}
        <svelte:boundary>
          <View input={part.input as object} output={part.output} state={part.state} errorText={part.errorText} toolCallId={part.id} {open} />
          {#snippet failed()}<ToolCallCard part={cardPart(part)} label={toolLabel(find(part.name), part.name, true)} timeoutMs={0} />{/snippet}
        </svelte:boundary>
      {/if}
    {/if}
  {/each}
  {#if turn.sources && !running}<TurnSources {chat} sources={turn.sources} {idPrefix} bind:all={allSources} />{/if}
  {#each pending as request (request.id)}
    <ChatApproval {chat} {request} {restoreFocus} />
  {/each}
{/snippet}

<article {...rest} class={['ca-turn', className]} data-status={turn.status} data-last={last || undefined} aria-labelledby="{uid}-name">
  <h3 class="ca-sr-only" id="{uid}-name">{t().agentChat.answerFrom}</h3>
  <ChatQuestion {chat} {turn} custom={ask} />

  {#if turn.status === 'queued'}
    <ChatQueued {chat} id={turn.id} />
  {:else}
    <div class="ca-turn__answer">
      {#if reply}{@render reply(turn, answerBody)}{:else}{@render answerBody()}{/if}

      {#if thinking || (running && last && chat.uploading !== null)}<ChatWait since={turn.startedAt} uploading={chat.uploading} />{/if}
      <ChatOutcome {chat} {turn} {calls} {last} {actions} />
    </div>
  {/if}
</article>
