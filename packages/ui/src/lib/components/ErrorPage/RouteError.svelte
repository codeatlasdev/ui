<script lang="ts">
  /**
   * RouteError: the error page of a route (`+error.svelte`, an `errorComponent`). The page heading is the
   * announcement (the route announcer reads it), so there is no live region. `error` takes the shape
   * SvelteKit's `page.error` has: `{ status?, message? }`. `onretry` is usually `invalidateAll` or a router reload.
   */
  import ErrorPage from './ErrorPage.svelte';

  interface Props {
    error?: { status?: number; message?: string } | null;
    /** Shows the retry button. */
    onretry?: () => void;
    /** Overrides `error.status`. */
    status?: number;
    retryLabel?: string;
    class?: string;
  }

  let { error, onretry, status, retryLabel, class: className = '' }: Props = $props();
</script>

<ErrorPage
  status={status ?? error?.status ?? 500}
  message={error?.message}
  {onretry}
  {retryLabel}
  class={className}
/>
