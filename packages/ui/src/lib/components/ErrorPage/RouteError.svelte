<script lang="ts">
  /**
   * RouteError: the error page of a route (`+error.svelte`, an `errorComponent`). The page heading is the
   * announcement (the route announcer reads it), so there is no live region. `error` takes the shape
   * SvelteKit's `page.error` has: `{ status?, message? }`. `onretry` is usually `invalidateAll` or a router reload.
   */
  import type { ComponentProps } from 'svelte';
  import ErrorPage from './ErrorPage.svelte';

  /** Other attributes go to the root `<ErrorPage>`, which forwards them to its element. */
  interface Props extends Omit<ComponentProps<typeof ErrorPage>, 'error' | 'onretry' | 'status' | 'retryLabel' | 'class' | 'message' | 'children'> {
    error?: { status?: number; message?: string } | null;
    /** Shows the retry button. */
    onretry?: () => void;
    /** Overrides `error.status`. */
    status?: number;
    retryLabel?: string;
    class?: string;
  }

  let { error, onretry, status, retryLabel, class: className = '', ...rest }: Props = $props();
</script>

<ErrorPage {...rest}
  status={status ?? error?.status ?? 500}
  message={error?.message}
  {onretry}
  {retryLabel}
  class={className}
/>
