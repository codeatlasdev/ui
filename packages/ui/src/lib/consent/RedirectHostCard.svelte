<script lang="ts">
  import { ExternalLink } from '@lucide/svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { useMessages } from '../i18n/state.svelte.js';
  import { consentScreen } from '../i18n/groups/consentScreen.js';
  const t = useMessages(consentScreen);

  /**
   * RedirectHostCard: where the person lands after deciding, in large type, and optionally who published the
   * app. The host is text only (never a link): pass `hostOf(redirectUri)`, which shows what the browser will
   * really open.
   *
   * <RedirectHostCard host="claude.ai" publisher="anthropic.com" />
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
    /** The host the browser returns to. */
    host: string;
    /** The host that published the app. */
    publisher?: string;
    class?: string;
  }

  let { host, publisher, class: className = '', ...rest }: Props = $props();
</script>

<div {...rest} class="ca-redirect {className}">
  <ExternalLink size={18} stroke-width={2} aria-hidden="true" />
  <dl class="ca-redirect__list">
    <div class="ca-redirect__row">
      <dt>{t().consentScreen.returnTo}</dt>
      <dd class="ca-redirect__host">{host}</dd>
    </div>
    {#if publisher}
      <div class="ca-redirect__row">
        <dt>{t().consentScreen.publishedBy}</dt>
        <dd class="ca-redirect__publisher">{publisher}</dd>
      </div>
    {/if}
  </dl>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  :global(.ca-redirect) {
    display: flex;
    gap: var(--ca-space-3);
    align-items: flex-start;
    padding: var(--ca-space-3) var(--ca-space-4);
    border: var(--ca-border-width) solid var(--ca-outline-default);
    border-radius: var(--ca-radius-md);
    color: var(--ca-text-primary);
  }
  :global(.ca-redirect > svg) { flex: none; margin-block-start: var(--ca-space-1); color: var(--ca-text-secondary); }
  :global(.ca-redirect__list) { margin: 0; min-inline-size: 0; display: grid; gap: var(--ca-space-1); }
  :global(.ca-redirect__row) { display: grid; gap: 0; }
  :global(.ca-redirect__row > dt) { font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
  :global(.ca-redirect__row > dd) { margin: 0; overflow-wrap: anywhere; }
  :global(.ca-redirect__host) {
    font-family: var(--ca-font-mono);
    font-size: var(--ca-font-size-h6);
    font-weight: var(--ca-font-weight-semibold);
  }
  :global(.ca-redirect__publisher) { font-family: var(--ca-font-mono); font-size: var(--ca-font-size-body2); }
}
</style>
