<script lang="ts">
  import { DEV } from 'esm-env';
  import { crash } from '../../i18n/groups/crash.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import ErrorPage from '../ErrorPage/ErrorPage.svelte';
  const t = useMessages(crash);

  /** The fallback of `CrashBoundary`, loaded after a crash. In development it shows the error's message. */
  let { error, reset }: { error: unknown; reset: () => void } = $props();
</script>

<ErrorPage {error} alert inline status={null} title={t().crash.message} message={DEV ? (error as Error)?.message : t().crash.message} onretry={reset} retryLabel={t().crash.retry} hideActions />
