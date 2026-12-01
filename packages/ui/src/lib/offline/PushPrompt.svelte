<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { BellRing } from '@lucide/svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { offline } from '../i18n/groups/offline.js';
  import Alert from '../components/Alert/Alert.svelte';
  import Button from '../components/Button/Button.svelte';
  import { platform } from '../pwa/detect.js';
  import type { PushFlow } from './push.svelte.js';
  const t = useMessages(offline);

  /**
   * PushPrompt: the screen of each push state. Idle is the pre-prompt (why, and a button that asks); denied says
   * how to allow notifications again, because a page cannot ask twice, with a "Try again" that re-reads the
   * permission; error shows the reason. Renders nothing where push is unsupported.
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
    /** The flow to drive: `createPushFlow({ api })`. */
    flow: PushFlow;
    class?: string;
  }
  let { flow, class: className = '', ...rest }: Props = $props();

  // After mount the platform is the browser's; the server prints the general instruction.
  const ios = $derived(typeof navigator !== 'undefined' && /^(ios|ipados)$/.test(platform()));
  const reason = $derived(flow.error instanceof Error ? flow.error.message : flow.error ? String(flow.error) : '');
</script>

{#if flow.state !== 'unsupported'}
  <div {...rest} class="ca-push-prompt {className}" data-state={flow.state}>
    {#if flow.state === 'denied'}
      <Alert severity="warning" title={t().offline.pushBlocked} role="status">
        <p class="ca-push-prompt__text">{ios ? t().offline.pushBlockedHowIos : t().offline.pushBlockedHow}</p>
        <Button size="sm" variant="outlined" onclick={() => flow.refresh()}>{t().offline.retry}</Button>
      </Alert>
    {:else if flow.state === 'error'}
      <Alert severity="error" title={t().offline.pushError} role="status">
        {#if reason}<p class="ca-push-prompt__text">{reason}</p>{/if}
        <Button size="sm" variant="outlined" onclick={() => flow.enable()}>{t().offline.retry}</Button>
      </Alert>
    {:else if flow.state === 'subscribed'}
      <div class="ca-push-prompt__row">
        <BellRing size={18} aria-hidden="true" />
        <span class="ca-push-prompt__title">{t().offline.pushOn}</span>
        <Button size="sm" variant="outlined" onclick={() => flow.disable()}>{t().offline.pushTurnOff}</Button>
      </div>
    {:else}
      <div class="ca-push-prompt__row">
        <BellRing size={18} aria-hidden="true" />
        <div class="ca-push-prompt__copy">
          <span class="ca-push-prompt__title">{t().offline.pushTitle}</span>
          <span class="ca-push-prompt__text">{t().offline.pushBody}</span>
        </div>
        <Button size="sm" disabled={flow.state === 'subscribing'} onclick={() => flow.enable()}>
          {flow.state === 'subscribing' ? t().offline.pushTurningOn : t().offline.pushTurnOn}
        </Button>
      </div>
    {/if}
  </div>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-push-prompt__row {
      display: flex;
      align-items: center;
      gap: var(--ca-space-3);
      padding: var(--ca-space-3) var(--ca-space-4);
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      border-radius: var(--ca-radius-lg);
      background: var(--ca-surface-raised, transparent);
    }
    .ca-push-prompt__copy {
      display: flex;
      flex: 1;
      min-width: 0;
      flex-direction: column;
      gap: var(--ca-space-0-5);
    }
    .ca-push-prompt__row > .ca-push-prompt__title { flex: 1; }
    .ca-push-prompt__title {
      font-size: var(--ca-font-size-body2);
      font-weight: var(--ca-font-weight-semibold);
      color: var(--ca-text-primary);
    }
    .ca-push-prompt__text {
      margin: 0 0 var(--ca-space-2);
      font-size: var(--ca-font-size-caption);
      line-height: var(--ca-line-height-body);
      color: var(--ca-text-secondary);
    }
    .ca-push-prompt__copy > .ca-push-prompt__text { margin: 0; }
}
</style>
