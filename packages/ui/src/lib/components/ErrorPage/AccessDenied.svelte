<script lang="ts">
  /**
   * AccessDenied: "No access" with status 403, for a signed-in person who lacks the permission. It is
   * not a 404: the page exists, they may not see it. A heading, not a live region.
   */
  import type { ComponentProps } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { errorPage } from '../../i18n/groups/errorPage.js';
  import ErrorPage from './ErrorPage.svelte';
  const t = useMessages(errorPage);

  /** Other attributes go to the root `<ErrorPage>`, which forwards them to its element. */
  interface Props extends Omit<ComponentProps<typeof ErrorPage>, 'message' | 'title' | 'inline' | 'minHeight' | 'hideActions' | 'class' | 'status' | 'children'> {
    /** Replaces the default hint. */
    message?: string;
    /** Replaces the default title. */
    title?: string;
    /** Fill the space of the content it replaces instead of the viewport. */
    inline?: boolean;
    /** Height of the content this replaces, any CSS length. */
    minHeight?: string;
    hideActions?: boolean;
    class?: string;
  }

  let { message, title, inline = false, minHeight, hideActions = false, class: className = '', ...rest }: Props = $props();
</script>

<ErrorPage {...rest}
  status={403}
  title={title ?? t().errorPage.noAccessTitle}
  message={message ?? t().errorPage.noAccessHint}
  inline={inline || minHeight !== undefined}
  {minHeight}
  {hideActions}
  class={className}
/>
