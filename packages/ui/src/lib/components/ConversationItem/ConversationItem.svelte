<script lang="ts">
  import { linkUrl } from '../../utils/safe-url.js';
  import './conversation-item.css';
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { BellOff, Pin } from '@lucide/svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { chat } from '../../i18n/groups/chat.js';
  import { devWarn } from '../../utils/dev-warn.js';
  import { useFeedOption } from '../FeedList/feed-option.js';
  const t = useMessages(chat);

  /**
   * ConversationItem: one row of an inbox. Avatar, then title and time on the first line, preview
   * and indicators (pinned, muted, unread count) on the second. The whole row is the hit area.
   * Renders `<a>` with `href`, otherwise `<button type="button">`. In a `FeedList selectable` the option is the control:
   * the row is a plain `<div>`, and `onselect` of the list replaces `onclick` and `href`.
   *
   * Usage:
   *   <ConversationItem title="Ana" time="14:32" preview="See you" unread={3} active onclick={open}>
   *     {#snippet avatar()}<Avatar fallback="A" />{/snippet}
   *   </ConversationItem>
   */
  interface Props {
    /** Conversation name. */
    title: string;
    /** Time of the last message, for example `14:32`. */
    time?: string;
    /** Last message, truncated to one line; the whole text is its tooltip. */
    preview?: string;
    /** Leading icon or ticks rendered before the preview. */
    previewIcon?: Snippet;
    /**
     * A third line inside the card (context, stage, owner, status badges), so the whole card is one click
     * target (#1022). Text and badges only: a control here would nest inside the row's button or link.
     */
    meta?: Snippet;
    /** Avatar slot. */
    avatar?: Snippet;
    /** Unread count. Shown as a pill, capped at `99+`. Hidden at 0. */
    unread?: number;
    /** Show the pin indicator. */
    pinned?: boolean;
    /** Show the muted indicator and quiet the unread pill. */
    muted?: boolean;
    /** Selected row: `aria-current="true"` and a selected background. */
    active?: boolean;
    /** Replace the preview with the typing label. */
    typing?: boolean;
    /** Not available now (another conversation is responding): a disabled button, or an `aria-disabled` link out of the Tab order. */
    disabled?: boolean;
    /** Renders an `<a>` instead of a button. */
    href?: string;
    /** Click handler. */
    onclick?: (event: MouseEvent) => void;
    /** Extra class on the row. */
    class?: string;
  }
  let {
    title,
    time,
    preview,
    previewIcon,
    meta,
    avatar,
    unread,
    pinned = false,
    muted = false,
    active = false,
    typing = false,
    disabled = false,
    href,
    onclick,
    class: className = '',
    ...rest
  }: Props = $props();

  const inOption = useFeedOption();
  $effect(() => {
    if (inOption() && (href || onclick))
      devWarn('conversation-in-option', '<ConversationItem> in a `FeedList selectable` ignores `href` and `onclick`: the list selects the row. Use `onselect` of the FeedList.');
  });

  let hasUnread = $derived(!!unread && unread > 0);
  let unreadText = $derived(unread && unread > 99 ? '99+' : String(unread ?? 0));
</script>

{#snippet content()}
  {#if avatar}<span class="ca-conversation__avatar">{@render avatar()}</span>{/if}
  <span class="ca-conversation__main">
    <span class="ca-conversation__line">
      <span class="ca-conversation__title" data-ca-typeahead {title}>{title}</span>
      {#if time}<span class="ca-conversation__time">{time}</span>{/if}
    </span>
    <span class="ca-conversation__line">
      <span class="ca-conversation__previewrow">
        {#if previewIcon && !typing}<span class="ca-conversation__previewicon">{@render previewIcon()}</span>{/if}
        {#if typing}
          <span class="ca-conversation__preview ca-conversation__preview--typing">{t().chat.typing}</span>
        {:else if preview}
          <span class="ca-conversation__preview" title={preview}>{preview}</span>
        {/if}
      </span>
      <span class="ca-conversation__flags">
        {#if muted}<BellOff size={14} role="img" aria-label={t().chat.muted} />{/if}
        {#if pinned}<Pin size={14} role="img" aria-label={t().chat.pinned} />{/if}
        {#if hasUnread}
          <span
            class={['ca-conversation__unread', { 'ca-conversation__unread--muted': muted }]}
            role="img"
            aria-label={t().chat.unread(unread ?? 0)}>{unreadText}</span>
        {/if}
      </span>
    </span>
    {#if meta}<span class="ca-conversation__meta">{@render meta()}</span>{/if}
  </span>
{/snippet}

{#if inOption()}
  <!-- The option around it says which row is selected. -->
  <div {...rest} class={['ca-conversation', className, { 'ca-conversation--unread': hasUnread }]} data-disabled={disabled ? '' : undefined}>{@render content()}</div>
{:else if href}
  <a
    {...rest}
    href={linkUrl(href, 'ConversationItem')}
    class={['ca-conversation', className, { 'ca-conversation--unread': hasUnread, 'ca-conversation--active': active }]}
    aria-current={active ? 'true' : undefined}
    aria-disabled={disabled || undefined}
    tabindex={disabled ? -1 : undefined}
    onclick={disabled ? (e) => e.preventDefault() : onclick}
  >{@render content()}</a>
{:else}
  <button
    {...rest}
    type="button"
    {disabled}
    class={['ca-conversation', className, { 'ca-conversation--unread': hasUnread, 'ca-conversation--active': active }]}
    aria-current={active ? 'true' : undefined}
    {onclick}
  >{@render content()}</button>
{/if}
