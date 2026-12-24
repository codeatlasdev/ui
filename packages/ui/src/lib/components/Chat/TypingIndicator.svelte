<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { composer } from '../../i18n/groups/composer.js';
  const t = useMessages(composer);

  /**
   * TypingIndicator: three dots and a live sentence, "Ana and Bruno are typing…". `names` builds the sentence
   * (one, two, three, or two names and a count); without names, `label` (default a localized "Typing…") is shown
   * while `active`, which is how a bot's "Thinking…" goes. The sentence sits in a polite live region that is in
   * the page before it has text, so it is read when it appears; the dots are decoration. Under
   * `prefers-reduced-motion` the dots stand still and the sentence carries the state. The row keeps its height
   * while empty (`reserve`), so a message list above it does not jump when someone starts typing.
   *
   * Usage:
   *   <TypingIndicator names={typingNow} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'role' | 'aria-live'> {
    /** Who is typing. Empty: nothing is shown (unless `active` with a `label`). */
    names?: readonly string[];
    /** Show the indicator with `label` and no names (a bot is working). */
    active?: boolean;
    /** The sentence when there are no names. Default: a localized "Typing…". */
    label?: string;
    /** Keep one line of height while nobody is typing. Default true. */
    reserve?: boolean;
    class?: string;
  }
  let { names = [], active = false, label, reserve = true, class: className = '', ...rest }: Props = $props();

  const text = $derived.by(() => {
    const n = names.length;
    const m = t().composer.typing;
    if (n === 1) return m.one(names[0]);
    if (n === 2) return m.two(names[0], names[1]);
    if (n === 3) return m.three(names[0], names[1], names[2]);
    if (n > 3) return m.many(names[0], names[1], n - 2);
    return active ? (label ?? m.someone) : '';
  });
</script>

<div {...rest} class={['ca-typing', className, { 'ca-typing--reserve': reserve }]} role="status" aria-live="polite">
  {#if text}
    <span class="ca-typing__dots" aria-hidden="true"><i></i><i></i><i></i></span>
    <span class="ca-typing__text">{text}</span>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-typing {
      display: flex;
      align-items: center;
      gap: var(--ca-space-2);
      min-inline-size: 0;
      color: var(--ca-text-secondary);
      font-size: var(--ca-font-size-caption);
    }
    .ca-typing--reserve { min-block-size: var(--ca-typing-reserve-min-height, 1.5rem); }
    .ca-typing__text { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ca-typing__dots { display: inline-flex; gap: calc(var(--ca-space-1) * 0.75); flex: none; }
    .ca-typing__dots i {
      inline-size: calc(var(--ca-space-1) * 1.25);
      block-size: calc(var(--ca-space-1) * 1.25);
      border-radius: var(--ca-radius-pill);
      background: currentColor;
      animation: ca-typing-bounce calc(var(--ca-typing-dots-duration, 1.2s) * var(--ca-motion-scale, 1)) var(--ca-typing-dots-ease, ease-in-out) infinite;
    }
    .ca-typing__dots i:nth-child(2) { animation-delay: var(--ca-typing-dots-delay, 0.15s); }
    .ca-typing__dots i:nth-child(3) { animation-delay: var(--ca-typing-dots-last-delay, 0.3s); }
    @keyframes ca-typing-bounce {
      0%, 60%, 100% { transform: translateY(0); opacity: 0.5; }
      30% { transform: translateY(-3px); opacity: 1; }
    }
    @media (prefers-reduced-motion: reduce) {
      .ca-typing__dots { display: none; }
    }
}
</style>
