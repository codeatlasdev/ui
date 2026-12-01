<script lang="ts">
  import { onMount, type ComponentProps } from 'svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { offline } from '../i18n/groups/offline.js';
  import Alert from '../components/Alert/Alert.svelte';
  import Spinner from '../components/Spinner/Spinner.svelte';
  import type { Outbox } from './outbox.svelte.js';

  /** Other attributes go to the banner's root `<Alert>`, which forwards them to its element. */
  interface Props extends Omit<ComponentProps<typeof Alert>, 'severity' | 'variant' | 'role' | 'class' | 'children'> {
    /**
     * The connection: `live` shows nothing, `reconnecting` and `offline` a banner. Omit it and the banner follows
     * the browser's `online` and `offline` events, so it shows at once when the network drops.
     */
    status?: 'live' | 'reconnecting' | 'offline';
    /** The outbox whose queue the banner reports (`pending` and `syncing`). */
    outbox?: Outbox<any>;
    /** Actions waiting to be sent, when you do not pass an `outbox`. */
    pending?: number;
    /** The queue is emptying, when you do not pass an `outbox`. */
    syncing?: boolean;
    /** `banner` spans its container edge to edge; `inline` is a card in the flow. @default "banner" */
    variant?: 'inline' | 'banner';
    class?: string;
  }

  let { status, outbox, pending, syncing, variant = 'banner', class: className = '', ...rest }: Props = $props();

  const t = useMessages(offline);
  let online = $state(true);

  onMount(() => {
    online = navigator.onLine;
    const up = () => (online = true);
    const down = () => (online = false);
    addEventListener('online', up);
    addEventListener('offline', down);
    return () => {
      removeEventListener('online', up);
      removeEventListener('offline', down);
    };
  });

  const connection = $derived(status ?? (online ? 'live' : 'offline'));
  const queued = $derived(outbox?.pending ?? pending ?? 0);
  const emptying = $derived((outbox?.syncing ?? syncing ?? false) && queued > 0);
  const message = $derived(
    connection === 'offline'
      ? queued > 0
        ? t().offline.offlineQueued(queued)
        : t().offline.offline
      : connection === 'reconnecting'
        ? t().offline.reconnecting
        : emptying
          ? t().offline.syncing(queued)
          : ''
  );
</script>

{#if message}
  <Alert
    {...rest}
    severity={connection === 'offline' ? 'warning' : 'info'}
    {variant}
    role="status"
    class="ca-connection-status {className}"
  >
    <span class="ca-connection-status__line">
      {#if connection !== 'offline'}<Spinner size={14} label="" aria-hidden="true" role="presentation" />{/if}
      {message}
    </span>
  </Alert>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-connection-status__line {
      display: inline-flex;
      align-items: center;
      gap: var(--ca-space-2);
    }
}
</style>
