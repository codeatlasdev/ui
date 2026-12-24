<script lang="ts" module>
  /** Failures that already sounded, by id, so a re-render or a remount never plays the cue twice. */
  const sounded: string[] = [];
</script>

<script lang="ts">
  import { untrack } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { CircleAlert } from '@lucide/svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { aiChat } from '../../i18n/groups/aiChat.js';
  import { chatExtra } from '../../i18n/groups/chatExtra.js';
  import { cueFor, soundBus, type SoundProp } from '../../utils/sound-bus.js';
  import Button from '../Button/Button.svelte';
  import type { ChatErrorCode } from './chat.js';
  const t = useMessages(aiChat);
  const extra = useMessages(chatExtra);

  /**
   * ChatError: why the answer did not arrive, from a code (`run_in_progress`, `rate_limited`, `network`,
   * `timeout`, `unknown`) instead of free text, so the wording is localized and stays the same. One
   * `role="alert"`, spoken once; focus goes to Try again when `onretry` is given. Pass `message` to
   * replace the text of the code (a quota with the real number). `onretry` must not add the question a
   * second time (see `StreamControls`). The error cue plays at most once per `id`, and only with `sound`.
   * `retryAfter` (seconds) counts down and then calls `onretry`; "Try again" stays and tries now.
   *
   * Usage:
   *   <ChatError code="run_in_progress" id={error.id} onretry={retry} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'id' | 'class' | 'role'> {
    code: ChatErrorCode;
    message?: string;
    onretry?: () => void;
    /** Seconds until `onretry` runs by itself. The ticking number is not announced. */
    retryAfter?: number;
    /** Identity of this failure: throttles the sound. */
    id?: string;
    /** Play the `error` cue (needs `@codeatlasdev/ui/sound`), once per `id`. */
    sound?: SoundProp;
    class?: string;
  }
  let { code, message, onretry, retryAfter, id, sound, class: className = '', ...rest }: Props = $props();

  let root = $state<HTMLElement>();
  let left = $state(0);

  $effect(() => {
    if (retryAfter === undefined || !onretry) return;
    const end = Date.now() + retryAfter * 1000;
    left = Math.ceil(retryAfter);
    const timer = setInterval(() => {
      left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      if (left > 0) return;
      clearInterval(timer);
      untrack(() => onretry?.());
    }, 1000);
    return () => clearInterval(timer);
  });

  $effect(() => {
    void id;
    root?.querySelector('button')?.focus();
  });

  $effect(() => {
    const cue = cueFor(sound, 'error');
    if (!cue || (id !== undefined && sounded.includes(id))) return;
    if (id !== undefined) sounded.push(id);
    if (sounded.length > 50) sounded.shift();
    soundBus.emit(cue);
  });
</script>

<div {...rest} bind:this={root} class="ca-chat-error {className}" role="alert">
  <CircleAlert size={18} stroke-width={2} aria-hidden="true" />
  <p class="ca-chat-error__text">{message ?? t().aiChat.error[code]}{#if left > 0}<span aria-hidden="true"> {extra().chatExtra.retryIn(left)}</span>{/if}</p>
  {#if onretry}<Button size="sm" variant="outlined" onclick={onretry}>{t().aiChat.stream.retry}</Button>{/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-chat-error {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ca-space-2) var(--ca-space-3);
      padding: var(--ca-space-2-5) var(--ca-space-3);
      border: var(--ca-border-width) solid var(--ca-semantic-error);
      border-radius: var(--ca-radius-md);
      color: var(--ca-text-primary);
      font-size: var(--ca-font-size-body2);
    }
    .ca-chat-error > :global(svg) { flex: none; color: var(--ca-semantic-error); }
    .ca-chat-error__text { flex: 1; margin: 0; min-inline-size: var(--ca-chat-error-text-min-width, 12rem); overflow-wrap: anywhere; }
}
</style>
