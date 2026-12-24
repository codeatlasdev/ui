<script lang="ts">
  import { chain } from '../utils/chain.js';
  import type { HTMLAttributes } from 'svelte/elements';
  import { LifeBuoy } from '@lucide/svelte';
  import Button from '../components/Button/Button.svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { helpOffer } from '../i18n/groups/helpOffer.js';
  import { announce } from '../utils/announce.js';
  import type { StruggleKind } from './struggle.js';
  const t = useMessages(helpOffer);

  /**
   * HelpOffer: the quiet card that offers help when `createStruggleDetector` senses the person is stuck. It
   * shows while `signal` is set, says what it noticed in words from the catalog, never moves focus and is
   * announced once. Pair it with `gate: true` on the detector so it comes at most once per session.
   *
   * <HelpOffer {signal} onaccept={() => (reportOpen = true)} ondismiss={() => (signal = null)} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'aria-label'> {
    class?: string;
    /** What the detector saw; `null` hides the card. */
    signal: StruggleKind | null;
    /** The person took the offer. */
    onaccept?: (signal: StruggleKind) => void;
    ondismiss?: () => void;
  }
  let { class: className = '', signal, onaccept, ondismiss, ...rest }: Props = $props();

  const line = { 'rage-click': 'rageClick', 'dead-click': 'rageClick', 'disabled-click': 'disabledClick', 'invalid-submit': 'invalidSubmit' } as const;
  const text = $derived(signal ? t().helpOffer[line[signal]] : '');

  $effect(() => {
    if (text) announce(text);
  });
</script>

{#if signal}
  <!-- Escape from a button inside the card dismisses it; the card itself is not a widget. -->
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <section {...rest}
    class="ca-help-offer {className}"
    aria-label={t().helpOffer.label}
    data-signal={signal}
    data-ca-feedback-exclude
    onkeydown={chain(rest.onkeydown, (e) => e.key === 'Escape' && ondismiss?.())}
  >
    <LifeBuoy size={20} stroke-width={2} aria-hidden="true" />
    <p class="ca-help-offer__text">{text}</p>
    <div class="ca-help-offer__actions">
      <Button size="sm" onclick={() => onaccept?.(signal)}>{t().helpOffer.accept}</Button>
      <Button size="sm" variant="ghost" tone="neutral" onclick={ondismiss}>{t().helpOffer.dismiss}</Button>
    </div>
  </section>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  :global(.ca-help-offer) {
    position: fixed;
    inset-inline-end: max(var(--ca-space-4), var(--ca-safe-right));
    inset-block-end: max(var(--ca-space-4), var(--ca-safe-bottom));
    z-index: var(--ca-z-snackbar);
    display: grid;
    grid-template-columns: auto 1fr;
    gap: var(--ca-space-2) var(--ca-space-3);
    max-inline-size: min(var(--ca-help-width, 22rem), calc(100vw - var(--ca-space-8)));
    padding: var(--ca-space-3) var(--ca-space-4);
    border: var(--ca-border-width) solid var(--ca-outline-default);
    border-radius: var(--ca-radius-lg);
    background: var(--ca-surface-raised);
    color: var(--ca-text-primary);
    box-shadow: var(--ca-surface-shadow);
    animation: ca-help-in var(--ca-enter-base) var(--ca-ease-decelerate) both;
  }
  :global(.ca-help-offer > svg) { margin-block-start: var(--ca-space-0-5); color: var(--ca-brand-main); }
  :global(.ca-help-offer__text) { margin: 0; }
  :global(.ca-help-offer__actions) { grid-column: 2; display: flex; gap: var(--ca-space-2); flex-wrap: wrap; }
  @keyframes ca-help-in { from { opacity: 0; translate: 0 var(--ca-space-2); } }
  @media (prefers-reduced-motion: reduce) {
    :global(.ca-help-offer) { animation: none; }
  }
  @media (forced-colors: active) {
    :global(.ca-help-offer) { border-color: CanvasText; }
  }
}
</style>
