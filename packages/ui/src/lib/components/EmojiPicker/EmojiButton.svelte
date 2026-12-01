<script lang="ts">
  import { SmilePlus } from '@lucide/svelte';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import { emoji as emojiMessages } from '../../i18n/groups/emoji.js';
  import { emojiData } from '../../emoji/emoji.js';
  import type { CustomEmoji, EmojiPick, SkinTone } from '../../emoji/types.js';
  import IconButton from '../Button/IconButton.svelte';
  import Popover from '../Popover/Popover.svelte';
  import EmojiPicker from './EmojiPicker.svelte';
  const t = useMessages(emojiMessages);
  const currentLocale = useLocale();

  /**
   * EmojiButton: an icon button that opens an `EmojiPicker` in a popover (a bottom sheet on a phone). The picker
   * takes focus on its search field; Escape or a pick closes it and returns focus to the button. The emoji data
   * starts loading when the pointer or focus reaches the button, so the picker is ready when it opens.
   *
   * Usage:
   *   <EmojiButton onpick={(e) => react(e.emoji)} locale="pt-BR" />
   */
  interface Props {
    /** An emoji was chosen (see `EmojiPicker`). */
    onpick: (pick: EmojiPick) => void;
    /** Recently used emoji to keep and show. 0 turns the section off. */
    recents?: number;
    /** `auto` (default) remembers the reader's choice; 1 to 5 or `none` fixes it. */
    skinTone?: SkinTone;
    /** The team's own emoji, shown first. */
    customEmoji?: readonly CustomEmoji[];
    /** Language of names and search keywords. Default: the active UI locale. */
    locale?: string;
    /** Accessible name of the button and the picker. Default: a localized "Add emoji". */
    label?: string;
    /** Close after a pick (default). Turn it off to pick several in a row. */
    closeOnPick?: boolean;
    /** Bindable. Whether the picker is open. */
    open?: boolean;
    side?: 'top' | 'right' | 'bottom' | 'left';
    align?: 'start' | 'center' | 'end';
    size?: 'sm' | 'md' | 'lg';
    class?: string;
  }
  let {
    onpick,
    recents = 8,
    skinTone = 'auto',
    customEmoji,
    locale,
    label,
    closeOnPick = true,
    open = $bindable(false),
    side = 'top',
    align = 'end',
    size = 'md',
    class: className = '',
  }: Props = $props();

  const name = $derived(label ?? t().emoji.open);
  const warm = () => void emojiData(locale ?? currentLocale());
</script>

<Popover bind:open {side} {align} label={name} title={name} mobile="sheet" class="ca-emoji-pop">
  {#snippet triggerChild(props)}
    <IconButton {...props} variant="ghost" tone="neutral" {size} class={className} aria-label={name} onpointerenter={warm} onfocus={warm}>
      <SmilePlus size={20} aria-hidden="true" />
    </IconButton>
  {/snippet}
  {#snippet children({ close })}
    <EmojiPicker
      autofocus
      {recents}
      {skinTone}
      {customEmoji}
      {locale}
      label={name}
      onpick={(pick) => {
        onpick(pick);
        if (closeOnPick) close();
      }}
    />
  {/snippet}
</Popover>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    :global(.ca-emoji-pop) {
      --ca-popover-padding: 0;
      --ca-popover-max-width: none;
    }
}
</style>
