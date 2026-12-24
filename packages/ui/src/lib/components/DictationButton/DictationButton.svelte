<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { onMount, untrack } from 'svelte';
  import { Mic } from '@lucide/svelte';
  import { dictation } from '../../i18n/groups/dictation.js';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import IconButton from '../Button/IconButton.svelte';
  import { appendSpeech, type Recognition, speechRecognition } from './speech.js';

  /**
   * DictationButton: a mic that appends recognised speech to `value`, phrase by phrase, so what is typed
   * meanwhile is kept. It stops on a second press, on Escape and when the field is emptied (a send). It
   * draws nothing where the browser has no speech recognition, and says when the microphone is blocked.
   *
   * Usage:
   *   <MessageComposer bind:value {onsend}>
   *     {#snippet trailing()}<DictationButton bind:value lang="en-US" />{/snippet}
   *   </MessageComposer>
   */
  interface Props extends Omit<HTMLAttributes<HTMLSpanElement>, 'class' | 'onchange'> {
    /** Bindable. The text speech is appended to. */
    value?: string;
    /** Language spoken (BCP 47). Default: the locale of the page's `I18nProvider`. */
    lang?: string;
    disabled?: boolean;
    /** The text after a phrase was appended. */
    onchange?: (value: string) => void;
    class?: string;
  }
  let { value = $bindable(''), lang, disabled = false, onchange, class: className = '', ...rest }: Props = $props();

  const t = useMessages(dictation);
  const locale = useLocale();
  // Known after mount: the server cannot tell, and its render must match the first client one.
  let supported = $state(false);
  let session = $state.raw<Recognition | null>(null);
  let error = $state('');

  function stop() {
    const was = session;
    if (!was) return;
    session = null;
    // Nothing said before the stop is added after it.
    was.onresult = was.onerror = was.onend = null;
    was.abort();
  }

  function start() {
    const Api = speechRecognition();
    if (!Api) return;
    const next = new Api();
    next.lang = lang ?? locale();
    next.continuous = true;
    next.interimResults = false;
    next.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (!e.results[i].isFinal) continue;
        value = appendSpeech(value, e.results[i][0].transcript);
        onchange?.(value);
      }
    };
    next.onerror = (e) => {
      // Silence and our own stop are not failures.
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      error = e.error === 'not-allowed' || e.error === 'service-not-allowed' ? t().dictation.denied : t().dictation.failed;
    };
    next.onend = () => {
      if (session === next) session = null;
    };
    error = '';
    try {
      next.start();
      session = next;
    } catch {
      error = t().dictation.failed;
    }
  }

  let before = untrack(() => value);
  $effect(() => {
    if (value === '' && before !== '') untrack(stop);
    before = value;
  });
  $effect(() => {
    if (disabled) untrack(stop);
  });
  $effect(() => {
    if (!session) return;
    // Capture phase: the Escape that ends dictation does nothing else.
    const onkey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      stop();
    };
    window.addEventListener('keydown', onkey, true);
    return () => window.removeEventListener('keydown', onkey, true);
  });
  onMount(() => {
    supported = !!speechRecognition();
    return stop;
  });
</script>

{#if supported}
  <span {...rest} class="ca-dictation {className}" data-listening={session ? '' : undefined}>
    <IconButton variant="ghost" tone="neutral" aria-label={t().dictation.label} aria-pressed={!!session} {disabled} onclick={() => (session ? stop() : start())}>
      <Mic size={20} stroke-width={2} aria-hidden="true" />
    </IconButton>
    {#if error}<span class="ca-dictation__error" role="alert">{error}</span>{/if}
  </span>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-dictation { position: relative; display: inline-flex; flex: none; }
    .ca-dictation[data-listening] { border-radius: var(--ca-radius-pill); background: var(--ca-action-selected); color: var(--ca-semantic-error); box-shadow: inset 0 0 0 var(--ca-border-width-strong) var(--ca-semantic-error); }
    .ca-dictation__error {
      position: absolute;
      inset-block-end: calc(100% + var(--ca-space-1));
      inset-inline-end: 0;
      z-index: var(--ca-z-dropdown);
      inline-size: max-content;
      max-inline-size: min(var(--ca-dictation-error-max-width, 16rem), var(--ca-dictation-error-max-screen-width, 70vw));
      padding: var(--ca-space-2) var(--ca-space-3);
      border: var(--ca-border-width) solid var(--ca-semantic-error);
      border-radius: var(--ca-radius-md);
      background: var(--ca-surface-overlay);
      color: var(--ca-text-primary);
      font-size: var(--ca-font-size-caption);
    }
    @media (forced-colors: active) {
      .ca-dictation[data-listening] { outline: var(--ca-border-width-strong) solid Highlight; }
    }
}
</style>
