<script lang="ts">
  /**
   * RouteError: the error page of a route (`+error.svelte`, an `errorComponent`). The page heading is the
   * announcement (the route announcer reads it), so there is no live region. `error` takes the shape
   * SvelteKit's `page.error` has: `{ status?, message?, id? }`. The `id` of a server error is shown. `onretry` is usually `invalidateAll` or a router reload.
   */
  import type { ComponentProps } from 'svelte';
  import ErrorPage from './ErrorPage.svelte';

  /** Other attributes go to the root `<ErrorPage>`, which forwards them to its element. */
  interface Props extends Omit<ComponentProps<typeof ErrorPage>, 'error' | 'onretry' | 'status' | 'retryLabel' | 'class' | 'message' | 'children'> {
    error?: { status?: number; message?: string; id?: string } | null;
    /** Shows the retry button. */
    onretry?: () => void;
    /** Overrides `error.status`. */
    status?: number;
    retryLabel?: string;
    class?: string;
  }

  let { error, onretry, status, retryLabel, class: className = '', ...rest }: Props = $props();
  const code = $derived(status ?? error?.status ?? 500);
</script>

<!-- A 4xx is not logged: its id would lead support nowhere. -->
<ErrorPage errorId={code >= 500 ? error?.id : undefined} {...rest}
  {error}
  status={code}
  message={error?.message}
  {onretry}
  {retryLabel}
  class={className}
/>
