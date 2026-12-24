<script lang="ts">
  // The loading line and the failed-load alert of NotificationBell and NotificationCenter, which style it with
  // notification-status.css.
  import { useMessages } from '../../i18n/state.svelte.js';
  import { notificationBell } from '../../i18n/groups/notificationBell.js';
  import Button from '../Button/Button.svelte';

  let { loading, error, labels = {} }: {
    loading: boolean;
    error?: { onRetry?: () => void; message?: string };
    labels?: { loading?: string; error?: string; retry?: string };
  } = $props();
  const t = useMessages(notificationBell);
</script>

{#if loading}
  <div class="ca-notif-empty">{labels.loading ?? t().notificationBell.loading}</div>
{:else if error}
  <div class="ca-notif-error" role="alert">
    <span>{error.message ?? labels.error ?? t().notificationBell.error}</span>
    {#if error.onRetry}
      <Button variant="outlined" size="sm" onclick={() => error.onRetry?.()}>
        {labels.retry ?? t().notificationBell.retry}
      </Button>
    {/if}
  </div>
{/if}
