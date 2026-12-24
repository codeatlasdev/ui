<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { X } from '@lucide/svelte';
  import type { Snippet } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { composer } from '../../i18n/groups/composer.js';
  const t = useMessages(composer);

  /**
   * ComposerReply: the banner above a composer that says what the message answers (or edits): a tinted block
   * with "Replying to Ana", a preview of that message and a close button. Put it in `MessageComposer`'s `banner`
   * slot; Escape in the field calls the composer's `onescape`, where the app clears it.
   *
   * Usage:
   *   {#snippet banner()}<ComposerReply author="Ana" onclose={() => (replyTo = null)}>See the logs</ComposerReply>{/snippet}
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'onclose' | 'children' | 'class' | 'role' | 'aria-label'> {
    /** Whom the message answers. */
    author: string;
    /** Text before the author. Default a localized "Replying to {author}" (the whole sentence). */
    title?: string;
    /** The close button was pressed. */
    onclose?: () => void;
    /** Accessible name of the close button. Default a localized "Cancel reply". */
    closeLabel?: string;
    /** Preview of the message, one line. */
    children?: Snippet;
    class?: string;
  }
  let { author, title, onclose, closeLabel, children, class: className = '', ...rest }: Props = $props();
</script>

<div {...rest} class="ca-reply {className}" role="group" aria-label={title ?? t().composer.replyingTo(author)}>
  <div class="ca-reply__body">
    <span class="ca-reply__title">{title ?? t().composer.replyingTo(author)}</span>
    {#if children}<span class="ca-reply__preview">{@render children()}</span>{/if}
  </div>
  {#if onclose}
    <button type="button" class="ca-reply__close" aria-label={closeLabel ?? t().composer.cancelReply} onclick={onclose}>
      <X size={16} aria-hidden="true" />
    </button>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-reply {
      display: flex;
      align-items: center;
      gap: var(--ca-space-2);
      min-inline-size: 0;
      padding: var(--ca-space-1) var(--ca-space-2) var(--ca-space-1) var(--ca-space-3);
      border-inline-start: calc(var(--ca-border-width-strong) * 1.5) solid var(--ca-brand-main);
      border-radius: var(--ca-radius-sm);
      background: var(--ca-action-selected);
      font-size: var(--ca-font-size-caption);
    }
    .ca-reply__body { flex: 1; display: flex; flex-direction: column; min-inline-size: 0; }
    .ca-reply__title { color: var(--ca-brand-text); font-weight: var(--ca-font-weight-semibold); }
    .ca-reply__preview {
      color: var(--ca-text-secondary);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .ca-reply__close {
      appearance: none;
      flex: none;
      display: grid;
      place-items: center;
      inline-size: var(--ca-reply-close-size, 1.75rem);
      block-size: var(--ca-reply-close-size, 1.75rem);
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: var(--ca-radius-pill);
      background: none;
      color: var(--ca-text-secondary);
      cursor: pointer;
    }
    .ca-reply__close:hover { background: var(--ca-action-hover); color: var(--ca-text-primary); }
    @media (pointer: coarse) {
      .ca-reply__close { inline-size: var(--ca-touch-target); block-size: var(--ca-touch-target); }
    }
}
</style>
