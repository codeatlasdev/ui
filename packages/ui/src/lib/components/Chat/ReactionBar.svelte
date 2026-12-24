<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import type { Snippet } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { chat } from '../../i18n/groups/chat.js';
  import type { EmojiPick } from '../../emoji/types.js';
  import EmojiButton from '../EmojiPicker/EmojiButton.svelte';
  import type { Reaction } from './reaction.js';
  const t = useMessages(chat);

  /**
   * ReactionBar: the reaction chips of one message, with who reacted counted and yours marked. With `ontoggle`
   * each chip is a toggle button (`aria-pressed` is `mine`); without it the chips are plain text. The add button
   * comes last: `onadd` makes it an `EmojiButton` that opens the picker (its pick is passed on), or the `add`
   * slot takes any control of yours.
   *
   * Usage:
   *   <ReactionBar {reactions} ontoggle={(emoji, mine) => (mine ? unreact(emoji) : react(emoji))}
   *     onadd={(pick) => react(pick.emoji)} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'ontoggle' | 'class' | 'role' | 'aria-label'> {
    /** The chips, in the order to show. */
    reactions: readonly Reaction[];
    /** A chip was pressed: the emoji and whether it was already yours (so the app adds or removes it). */
    ontoggle?: (emoji: string, mine: boolean) => void;
    /** After the chips: an "Add reaction" `EmojiButton` whose pick arrives here. Wins over `add`. */
    onadd?: (pick: EmojiPick) => void;
    /** After the chips: your own "add reaction" control. */
    add?: Snippet;
    /** Accessible name of the group. Default: the localized reaction count. */
    label?: string;
    class?: string;
  }
  let { reactions, ontoggle, onadd, add, label, class: className = '', ...rest }: Props = $props();
</script>

{#if reactions.length > 0 || add || onadd}
  <div {...rest} class="ca-reactions {className}" role="group" aria-label={label ?? t().chat.reactions(reactions.length)}>
    {#each reactions as r (r.emoji)}
      {#if ontoggle}
        <button
          type="button"
          class={['ca-reactions__chip', { 'ca-reactions__chip--mine': r.mine }]}
          aria-pressed={r.mine ? 'true' : 'false'}
          aria-label={t().chat.reaction(r.label ?? r.emoji, r.count, !!r.mine)}
          onclick={() => ontoggle(r.emoji, !!r.mine)}
        >
          <span class="ca-x-reaction-glyph" aria-hidden="true">{#if r.icon}{@render r.icon()}{:else}{r.emoji}{/if}</span>{#if r.count !== undefined}<span class="ca-reactions__count" aria-hidden="true">{r.count}</span>{/if}
        </button>
      {:else}
        <span class={['ca-reactions__chip', { 'ca-reactions__chip--mine': r.mine }]} role="img" aria-label={t().chat.reaction(r.label ?? r.emoji, r.count, !!r.mine)}>
          <span class="ca-x-reaction-glyph" aria-hidden="true">{#if r.icon}{@render r.icon()}{:else}{r.emoji}{/if}</span>{#if r.count !== undefined}<span class="ca-reactions__count" aria-hidden="true">{r.count}</span>{/if}
        </span>
      {/if}
    {/each}
    {#if onadd}
      <EmojiButton size="sm" label={t().chat.addReaction} recents={8} onpick={onadd} />
    {:else if add}
      {@render add()}
    {/if}
  </div>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-reactions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ca-space-1);
      min-inline-size: 0;
    }
    .ca-reactions__chip {
      appearance: none;
      display: inline-flex;
      align-items: center;
      gap: var(--ca-space-1);
      margin: 0;
      padding: 0 var(--ca-space-2);
      border: 0;
      border-radius: var(--ca-radius-pill);
      background: var(--ca-surface-base);
      color: var(--ca-text-primary);
      box-shadow: inset 0 0 0 1px var(--ca-outline-default);
      font: inherit;
      font-size: var(--ca-font-size-caption);
      line-height: var(--ca-reactions-chip-leading, 1.5rem);
    }
    button.ca-reactions__chip { cursor: pointer; }
    button.ca-reactions__chip:hover { background: var(--ca-action-hover); }
    .ca-reactions__chip--mine {
      box-shadow: inset 0 0 0 1px var(--ca-brand-main);
      background: var(--ca-action-selected);
    }
    .ca-x-reaction-glyph { display: inline-flex; }
    .ca-reactions__count { font-variant-numeric: tabular-nums; }

    @media (pointer: coarse) {
      button.ca-reactions__chip { min-block-size: var(--ca-touch-target); min-inline-size: var(--ca-touch-target); justify-content: center; }
    }
    @media (forced-colors: active) {
      .ca-reactions__chip { border: 1px solid CanvasText; }
      .ca-reactions__chip--mine { border-width: var(--ca-border-width-strong); }
    }
}
</style>
