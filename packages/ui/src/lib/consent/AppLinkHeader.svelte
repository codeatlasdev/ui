<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import Avatar from '../components/Avatar/Avatar.svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { consentScreen } from '../i18n/groups/consentScreen.js';
  const t = useMessages(consentScreen);

  /**
   * AppLinkHeader: who is connecting to whom. The app's logo (or initials) on one side, the product's on the
   * other, and a connector between them that pulses while a decision is pending (still under reduced motion).
   * One image for a screen reader: "App to Product".
   *
   * <AppLinkHeader app={{ name: "Claude", src: "/claude.svg" }} product={{ name: "Wi" }} />
   */
  interface Party {
    name: string;
    /** Logo URL; initials show without it. */
    src?: string;
  }
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
    app: Party;
    product: Party;
    /** Stops the connector's pulse (a decision was made). Default false. */
    settled?: boolean;
    class?: string;
  }

  let { app, product, settled = false, class: className = '', ...rest }: Props = $props();
</script>

<div
  {...rest}
  class="ca-applink {className}"
  role="img"
  aria-label={t().consentScreen.link(app.name, product.name)}
  data-settled={settled ? '' : undefined}
>
  <Avatar src={app.src} alt={app.name} size="xl" shape="rounded" decorative />
  <span class="ca-applink__line" aria-hidden="true"><span class="ca-applink__dot"></span></span>
  <Avatar src={product.src} alt={product.name} size="xl" shape="rounded" decorative />
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  :global(.ca-applink) {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--ca-space-3);
  }
  :global(.ca-applink__line) {
    position: relative;
    inline-size: var(--ca-space-12);
    block-size: var(--ca-border-width);
    min-block-size: var(--ca-border-width-strong);
    background: var(--ca-outline-strong);
    border-radius: var(--ca-radius-pill);
  }
  :global(.ca-applink) { --ca-applink-run: calc(var(--ca-space-12) - var(--ca-space-2)); }
  :global([dir="rtl"] .ca-applink) { --ca-applink-run: calc((var(--ca-space-12) - var(--ca-space-2)) * -1); }
  :global(.ca-applink__dot) {
    position: absolute;
    inset-block-start: 50%;
    inset-inline-start: 0;
    inline-size: var(--ca-space-2);
    block-size: var(--ca-space-2);
    translate: 0 -50%;
    border-radius: var(--ca-radius-pill);
    background: var(--ca-brand-main);
    animation: ca-applink-run var(--ca-applink-dot-duration, 1.6s) var(--ca-ease-standard) infinite;
  }
  /* A decision was made: the dot rests in the middle of the line. */
  :global(.ca-applink[data-settled] .ca-applink__dot) {
    animation: none;
    translate: calc(var(--ca-applink-run) / 2) -50%;
  }
  @keyframes ca-applink-run {
    from { translate: 0 -50%; }
    to { translate: var(--ca-applink-run) -50%; }
  }
  @media (prefers-reduced-motion: reduce) {
    :global(.ca-applink__dot) { animation: none; translate: calc(var(--ca-applink-run) / 2) -50%; }
  }
  @media (forced-colors: active) {
    :global(.ca-applink__line) { background: CanvasText; }
    :global(.ca-applink__dot) { background: Highlight; }
  }
}
</style>
