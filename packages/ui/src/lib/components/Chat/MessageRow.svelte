<script lang="ts">
  import { devContrast } from '../../utils/dev-contrast.js';
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { Clock, TriangleAlert } from '@lucide/svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { chat } from '../../i18n/groups/chat.js';
  import { revealActions } from './message-actions.js';
  import ReactionBar from './ReactionBar.svelte';
  import type { EmojiPick } from '../../emoji/types.js';
  const t = useMessages(chat);

  type Reaction = { emoji: string; count?: number; mine?: boolean };

  /**
   * MessageRow: one message of a flat, team-chat timeline. No bubble: avatar, author and time on the first
   * message of a run, then `compact` continuation rows that show only the body (their time appears in the
   * gutter on hover or focus). Under the body: `reactions`. Above it: a `reply` reference. At the corner: the
   * `actions` toolbar, shown on hover, on keyboard focus anywhere inside the row and, on touch, by holding the
   * row (a scroll cancels the hold). `state` marks a message that has not left yet (`pending`) or never did
   * (`failed`, with `onretry`); `edited` and `highlighted` are plain flags.
   *
   * The row is an `<article>` named by its author; the time is a real `<time>` in every row (compact rows draw
   * it in the gutter), so a screen reader hears who and when without a hover. It has no live region: the list
   * that appends messages announces them. Pair it with `groupMessages()` for `compact` and `VirtualList` for
   * the scrolling.
   *
   * Usage:
   *   <MessageRow author="Ana" time="14:32" compact={g.compact}>Deploy is out.</MessageRow>
   */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'children'> {
    /** Author name, on the first message of a run. Also the accessible name of every row. */
    author: string;
    /** Avatar beside the first message of a run; continuation rows reserve its width. */
    avatar?: Snippet;
    /** Time text, for example `14:32`. */
    time?: string;
    /** Machine-readable time for the `<time>` element (`2026-11-30T14:32:00-03:00`). */
    datetime?: string;
    /** A continuation of the run above: no avatar or author, the time moves to the gutter. */
    compact?: boolean;
    /** Reference to the message this one answers, above the body. */
    reply?: Snippet;
    /** Makes the reply reference a button (jump to the original message). Needs `reply`. */
    onreplyclick?: () => void;
    /** Accessible name of the reply button. Default: a localized "Go to the quoted message. " plus the reply text. */
    replyLabel?: string;
    /** Reaction chips under the body. */
    reactions?: Reaction[];
    /** A chip was pressed (the emoji, and whether it was already yours). Without it the chips are plain text. */
    onreact?: (emoji: string, mine: boolean) => void;
    /** After the chips: an "Add reaction" `EmojiButton` whose pick arrives here. Shown even with no reaction yet. */
    onaddreaction?: (pick: EmojiPick) => void;
    /** After the chips: your own "add reaction" control. Shown even with no reaction yet. */
    addReaction?: Snippet;
    /** Toolbar at the row's top-right corner: hover, focus-within, or a long press on touch. */
    actions?: Snippet;
    /** `pending`: not confirmed yet. `failed`: never left; `onretry` adds a Retry button. */
    state?: 'pending' | 'failed';
    /** Retry button after a failed message. */
    onretry?: () => void;
    /** Shows a localized "edited" after the time. */
    edited?: boolean;
    /** A tinted row: the message a jump landed on, a search hit. */
    highlighted?: boolean;
    /** Message body. Whitespace is preserved and long words wrap. */
    children: Snippet;
    class?: string;
  }
  let {
    author,
    avatar,
    time,
    datetime,
    compact = false,
    reply,
    onreplyclick,
    replyLabel,
    reactions,
    onreact,
    onaddreaction,
    addReaction,
    actions,
    state,
    onretry,
    edited = false,
    highlighted = false,
    children,
    class: className = '',
    ...rest
  }: Props = $props();
</script>

<article
  {...rest}
  class="ca-msg-row {className}"
  class:ca-msg-row--compact={compact}
  data-state={state}
  data-highlighted={highlighted ? '' : undefined}
  aria-label={t().chat.from(author)}
  {@attach actions ? revealActions : undefined}
  {@attach devContrast('MessageRow')}
>
  <div class="ca-msg-row__gutter">
    {#if compact}
      {#if time}<time class="ca-msg-row__gutter-time" {datetime}>{time}</time>{/if}
    {:else if avatar}
      {@render avatar()}
    {/if}
  </div>
  <div class="ca-msg-row__main">
    {#if !compact}
      <div class="ca-msg-row__head">
        <span class="ca-msg-row__author">{author}</span>
        {#if time}<time class="ca-msg-row__time" {datetime}>{time}</time>{/if}
        {#if edited}<span class="ca-msg-row__edited">({t().chat.edited})</span>{/if}
      </div>
    {/if}
    {#if reply}
      {#if onreplyclick}
        <button type="button" class="ca-msg-row__reply ca-msg-row__reply--button" aria-label={replyLabel} onclick={onreplyclick}>
          {#if !replyLabel}<span class="ca-sr-only">{t().chat.goToQuote}.&nbsp;</span>{/if}{@render reply()}
        </button>
      {:else}
        <div class="ca-msg-row__reply">{@render reply()}</div>
      {/if}
    {/if}
    <div class="ca-msg-row__body">{@render children()}{#if compact && edited}<span class="ca-msg-row__edited"> ({t().chat.edited})</span>{/if}</div>
    {#if state}
      <div class="ca-msg-row__state">
        {#if state === 'pending'}
          <Clock size={14} aria-hidden="true" />
        {:else}
          <TriangleAlert size={14} aria-hidden="true" />
        {/if}
        <span>{t().chat.status[state === 'pending' ? 'pending' : 'failed']}</span>
        {#if state === 'failed' && onretry}
          <button type="button" class="ca-msg-row__retry" onclick={onretry}>{t().chat.retry}</button>
        {/if}
      </div>
    {/if}
    {#if (reactions && reactions.length > 0) || addReaction || onaddreaction}
      <div class="ca-msg-row__reactions"><ReactionBar reactions={reactions ?? []} ontoggle={onreact} onadd={onaddreaction} add={addReaction} /></div>
    {/if}
  </div>
  {#if actions}
    <div class="ca-msg-row__actions" role="group" aria-label={t().chat.messageActions}>{@render actions()}</div>
  {/if}
</article>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-msg-row {
      --ca-msg-gutter: 2.5rem;
      position: relative;
      display: flex;
      align-items: flex-start;
      gap: var(--ca-space-3);
      min-inline-size: 0;
      padding: var(--ca-space-1) var(--ca-space-4);
      color: var(--ca-text-primary);
      font-size: var(--ca-font-size-body2);
    }
    .ca-msg-row:not(.ca-msg-row--compact) { padding-block-start: var(--ca-space-2); }
    .ca-msg-row:hover,
    .ca-msg-row:focus-within,
    .ca-msg-row[data-actions-open] { background: var(--ca-action-hover); }
    .ca-msg-row[data-highlighted] { background: var(--ca-action-selected); }

    .ca-msg-row__gutter {
      flex: none;
      inline-size: var(--ca-msg-gutter);
      min-inline-size: var(--ca-msg-gutter);
      display: flex;
      justify-content: center;
      color: var(--ca-text-secondary);
      font-size: var(--ca-font-size-caption);
    }
    .ca-msg-row__gutter-time {
      align-self: center;
      opacity: 0;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .ca-msg-row:hover .ca-msg-row__gutter-time,
    .ca-msg-row:focus-within .ca-msg-row__gutter-time { opacity: 1; }

    .ca-msg-row__main {
      flex: 1;
      min-inline-size: 0;
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-0-5);
    }
    .ca-msg-row__head {
      display: flex;
      align-items: baseline;
      gap: var(--ca-space-2);
      min-inline-size: 0;
    }
    .ca-msg-row__author { font-weight: 600; overflow-wrap: anywhere; }
    .ca-msg-row__time,
    .ca-msg-row__edited {
      color: var(--ca-text-secondary);
      font-size: var(--ca-font-size-caption);
    }
    .ca-msg-row__body {
      white-space: pre-wrap;
      overflow-wrap: break-word;
    }
    .ca-msg-row[data-state='pending'] .ca-msg-row__body { color: var(--ca-text-secondary); }

    .ca-msg-row__reply {
      align-self: flex-start;
      max-inline-size: 100%;
      padding: var(--ca-space-0-5) var(--ca-space-2);
      border-inline-start: 3px solid var(--ca-outline-default);
      border-radius: var(--ca-radius-xs);
      color: var(--ca-text-secondary);
      font-size: var(--ca-font-size-caption);
      overflow: hidden;
    }
    .ca-msg-row__reply:empty { display: none; }
    .ca-msg-row__reply--button {
      appearance: none;
      border-block: 0;
      border-inline-end: 0;
      margin: 0;
      background: none;
      font: inherit;
      font-size: var(--ca-font-size-caption);
      text-align: start;
      cursor: pointer;
    }
    .ca-msg-row__reply--button:hover { background: var(--ca-action-hover); }
    .ca-msg-row__reply--button:focus-visible {
      outline: var(--ca-border-width-focus) solid var(--ca-focus-ring);
      outline-offset: 2px;
    }

    .ca-msg-row__state {
      display: flex;
      align-items: center;
      gap: var(--ca-space-1);
      color: var(--ca-text-secondary);
      font-size: var(--ca-font-size-caption);
    }
    .ca-msg-row[data-state='failed'] .ca-msg-row__state { color: var(--ca-semantic-error); }
    .ca-msg-row__retry {
      appearance: none;
      border: 0;
      margin: 0;
      padding: 0 var(--ca-space-1);
      background: none;
      color: inherit;
      font: inherit;
      font-weight: 600;
      text-decoration: underline;
      cursor: pointer;
      border-radius: var(--ca-radius-xs);
    }
    .ca-msg-row__retry:focus-visible {
      outline: var(--ca-border-width-focus) solid var(--ca-focus-ring);
      outline-offset: 2px;
    }
    .ca-msg-row__reactions { margin-block-start: var(--ca-space-1); }

    /* The toolbar lives inside the row, at its corner, so it never floats away from the message it acts on. */
    .ca-msg-row__actions {
      position: absolute;
      inset-block-start: calc(var(--ca-space-3) * -1);
      inset-inline-end: var(--ca-space-3);
      display: flex;
      align-items: center;
      gap: var(--ca-space-0-5);
      padding: var(--ca-space-0-5);
      border-radius: var(--ca-radius-md);
      background: var(--ca-surface-raised);
      box-shadow: inset 0 0 0 1px var(--ca-outline-default);
      opacity: 0;
      pointer-events: none;
    }
    .ca-msg-row:focus-within .ca-msg-row__actions,
    .ca-msg-row[data-actions-open] .ca-msg-row__actions {
      opacity: 1;
      pointer-events: auto;
    }
    /* Hover reveals it only where hover exists: on touch it sticks after a tap, hiding nothing but confusing. */
    @media (hover: hover) {
      .ca-msg-row:hover .ca-msg-row__actions { opacity: 1; pointer-events: auto; }
    }
    @media (pointer: coarse) {
      .ca-msg-row__reply--button,
      .ca-msg-row__retry { min-block-size: var(--ca-touch-target); }
    }
    @media (prefers-reduced-motion: no-preference) {
      .ca-msg-row__actions { transition: opacity calc(var(--ca-duration-fast) * var(--ca-motion-scale, 1)) var(--ca-ease-standard); }
    }
    @media (forced-colors: active) {
      .ca-msg-row__actions { border: 1px solid CanvasText; }
      .ca-msg-row[data-highlighted] { outline: 2px solid Highlight; }
    }
}
</style>
