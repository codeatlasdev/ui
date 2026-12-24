<script lang="ts">
  /**
   * OfflinePage: what the service worker answers with when a navigation fails. It measures which failure it was: no
   * network ("You are offline") or a server that does not answer ("We cannot reach the server"), asks again with a
   * growing pause, and reloads by itself once the origin answers.
   */
  import { onMount } from 'svelte';
  import ErrorPage from './ErrorPage.svelte';
  import { offlinePage } from '../../i18n/groups/offlinePage.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  const t = useMessages(offlinePage);

  interface Props {
    /** A same-origin URL that answers when the app is up. Asked with `HEAD`, which the worker lets through. @default '/' */
    probe?: string;
    /** What to do once it answers. @default reload the page */
    onback?: () => void;
    class?: string;
  }

  let { probe = '/', onback = () => location.reload(), class: className = '' }: Props = $props();

  const FIRST_PAUSE = 2000;
  const LONGEST_PAUSE = 30000;
  /** One automatic reload of a URL in this long: a page that keeps failing must not loop. */
  const ONCE = 30000;
  const MARK = 'ca-offline-reload';

  let online = $state(true);
  let pause = FIRST_PAUSE;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function answers() {
    try {
      return (await fetch(probe, { method: 'HEAD', cache: 'no-store' })).status < 500;
    } catch {
      return false;
    }
  }

  function reloadedJustNow() {
    try {
      const [url, at] = JSON.parse(sessionStorage.getItem(MARK) ?? '[]');
      if (url === location.href && Date.now() - at < ONCE) return true;
      sessionStorage.setItem(MARK, JSON.stringify([location.href, Date.now()]));
    } catch {
      // Storage blocked: reload anyway.
    }
    return false;
  }

  async function check(asked = false) {
    clearTimeout(timer);
    online = navigator.onLine;
    if (online && (await answers()) && (asked || !reloadedJustNow())) return onback();
    timer = setTimeout(check, pause);
    pause = Math.min(pause * 2, LONGEST_PAUSE);
  }

  onMount(() => {
    const changed = () => {
      pause = FIRST_PAUSE;
      void check();
    };
    addEventListener('online', changed);
    addEventListener('offline', changed);
    void check();
    return () => {
      clearTimeout(timer);
      removeEventListener('online', changed);
      removeEventListener('offline', changed);
    };
  });
</script>

<ErrorPage
  class={className}
  status={null}
  title={online ? t().offlinePage.serverTitle : t().offlinePage.offlineTitle}
  message={online ? t().offlinePage.serverHint : t().offlinePage.offlineHint}
  retryLabel={t().offlinePage.retry}
  onretry={() => check(true)}
  hideActions
/>
