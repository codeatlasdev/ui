<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { useMessages } from '../i18n/state.svelte.js';
  import { offline } from '../i18n/groups/offline.js';
  import Button from '../components/Button/Button.svelte';
  import Spinner from '../components/Spinner/Spinner.svelte';

  /** Other attributes go to the root `<span>`. */
  interface Props extends Omit<HTMLAttributes<HTMLSpanElement>, 'class' | 'role'> {
    /** `sending` while the action is on its way, `failed` once it did not get through. */
    status: 'sending' | 'failed';
    /** Try the send again. Shown on `failed`. */
    onretry?: () => void;
    /** Give the action up. Shown on `failed`. */
    ondiscard?: () => void;
    class?: string;
  }

  let { status, onretry, ondiscard, class: className = '', ...rest }: Props = $props();

  const t = useMessages(offline);
</script>

<span {...rest} class="ca-send-state ca-send-state--{status} {className}" role="status">
  {#if status === 'sending'}
    <Spinner size={12} label="" aria-hidden="true" role="presentation" />
    {t().offline.sending}
  {:else}
    <span class="ca-send-state__text">{t().offline.notSent}</span>
    {#if onretry}<Button size="sm" variant="ghost" onclick={onretry}>{t().offline.retry}</Button>{/if}
    {#if ondiscard}<Button size="sm" variant="ghost" tone="neutral" onclick={ondiscard}>{t().offline.discard}</Button>{/if}
  {/if}
</span>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-send-state {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ca-space-2);
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
    }

    .ca-send-state--failed .ca-send-state__text {
      color: var(--ca-semantic-error);
    }
}
</style>
