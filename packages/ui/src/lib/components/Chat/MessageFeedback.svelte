<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { ThumbsDown, ThumbsUp } from '@lucide/svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { aiChat } from '../../i18n/groups/aiChat.js';
  import Chip from '../Chip/Chip.svelte';
  import CopyButton from '../CopyButton/CopyButton.svelte';
  import IconButton from '../Button/IconButton.svelte';
  import type { Feedback } from './chat.js';
  const t = useMessages(aiChat);

  /**
   * MessageFeedback: the actions under a message. A pair of toggle buttons (`aria-pressed`) to rate a
   * response, a row of reasons after a thumbs down (`reasons`), and Copy (`copy`: the text to copy).
   * Tab reaches the pair once, the arrow keys move between the two, Enter or Space chooses; choosing the
   * chosen one again clears it. The buttons are always visible (not only on hover) and 44 px on touch.
   * A copy the browser refuses says "Could not copy" and never draws the check. `rating={false}` keeps
   * only Copy, for the user's own messages.
   *
   * Usage:
   *   <MessageFeedback bind:value={rating} copy={message.text} reasons={['Wrong', 'Too long']} onreason={send} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'onchange' | 'class'> {
    value?: Feedback | null;
    onchange?: (value: Feedback | null) => void;
    /** Show the rating buttons. Default true. */
    rating?: boolean;
    /** Reasons offered after a thumbs down. */
    reasons?: readonly string[];
    onreason?: (reason: string) => void;
    /** Text the Copy button copies. Without it there is no Copy button. */
    copy?: string;
    class?: string;
  }
  let { value = $bindable(null), onchange, rating = true, reasons = [], onreason, copy, class: className = '', ...rest }: Props = $props();

  let reason = $state<string | null>(null);
  let group = $state<HTMLElement>();

  function choose(next: Feedback) {
    value = value === next ? null : next;
    if (value !== 'down') reason = null;
    onchange?.(value);
  }

  function pick(r: string) {
    reason = r;
    onreason?.(r);
  }

  function keydown(e: KeyboardEvent) {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step || !group) return;
    const buttons = [...group.querySelectorAll<HTMLElement>('button')];
    const at = buttons.indexOf(document.activeElement as HTMLElement);
    buttons[(at + step + buttons.length) % buttons.length]?.focus();
    e.preventDefault();
  }

  // Roving tab stop: the chosen button, or the first one when nothing is chosen.
  const stop = $derived<Feedback>(value ?? 'up');
</script>

<div {...rest} class="ca-feedback {className}">
  {#if rating}
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div bind:this={group} class="ca-feedback__rate" role="group" aria-label={t().aiChat.feedback.label} onkeydown={keydown}>
      <IconButton variant="ghost" tone="neutral" class="ca-feedback__btn" aria-label={t().aiChat.feedback.up} aria-pressed={value === 'up'} tabindex={stop === 'up' ? 0 : -1} onclick={() => choose('up')}>
        <ThumbsUp size={16} stroke-width={2} />
      </IconButton>
      <IconButton variant="ghost" tone="neutral" class="ca-feedback__btn" aria-label={t().aiChat.feedback.down} aria-pressed={value === 'down'} tabindex={stop === 'down' ? 0 : -1} onclick={() => choose('down')}>
        <ThumbsDown size={16} stroke-width={2} />
      </IconButton>
    </div>
  {/if}
  {#if copy !== undefined}
    <CopyButton value={copy} label="" variant="ghost" tone="neutral" aria-label={t().aiChat.feedback.copy} />
  {/if}
  {#if rating && value === 'down' && reasons.length > 0}
    <div class="ca-feedback__reasons" role="group" aria-label={t().aiChat.feedback.reasons}>
      {#each reasons as r, i (i)}
        <Chip label={r} size="sm" selected={reason === r} onclick={() => pick(r)} />
      {/each}
    </div>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-feedback { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ca-space-1) var(--ca-space-2); }
    .ca-feedback__rate { display: inline-flex; gap: var(--ca-space-0-5); }
    .ca-feedback__reasons { display: flex; flex-wrap: wrap; gap: var(--ca-space-1-5); }
    .ca-feedback__rate :global(.ca-feedback__btn[aria-pressed='true']) {
      background: var(--ca-action-selected);
      color: var(--ca-brand-text);
    }
}
</style>
