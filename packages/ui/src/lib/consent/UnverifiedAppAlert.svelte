<script lang="ts">
  import Alert from '../components/Alert/Alert.svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { consentScreen } from '../i18n/groups/consentScreen.js';
  const t = useMessages(consentScreen);

  /**
   * UnverifiedAppAlert: the warning for an app that registered itself and is not on your allowlist. It is on
   * the page from the start, so it is a `note`, not a live alert. Pass the host the app will return to.
   *
   * <UnverifiedAppAlert host="app.example" />
   */
  interface Props {
    host: string;
    class?: string;
  }
  let { host, class: className = '' }: Props = $props();
</script>

<Alert severity="warning" role="note" aria-live="off" title={t().consentScreen.unverifiedTitle} class="ca-unverified {className}">
  {t().consentScreen.unverified(host)}
</Alert>
