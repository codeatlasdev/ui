<script lang="ts">
  import type { ComponentProps } from 'svelte';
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
  interface Props extends Omit<ComponentProps<typeof Alert>, 'host' | 'class' | 'severity' | 'role' | 'aria-live' | 'title' | 'children'> {
    host: string;
    class?: string;
  }
  let { host, class: className = '', ...rest }: Props = $props();
</script>

<Alert {...rest} severity="warning" role="note" aria-live="off" title={t().consentScreen.unverifiedTitle} class="ca-unverified {className}">
  {t().consentScreen.unverified(host)}
</Alert>
