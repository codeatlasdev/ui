<script lang="ts">
  /**
   * QueryError: a failed data fetch, in the place of the content it could not load. One layout with
   * `ErrorPage` (inline, no status number) plus a retry. It is a heading, not a live region: the text
   * is spoken once through `announce()`. Set `alert` when the failure follows something the user just did
   * (a refetch they asked for), and it becomes `role="alert"` instead.
   */
  import type { ComponentProps } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { errorPage } from '../../i18n/groups/errorPage.js';
  import { announce } from '../../utils/announce.js';
  import ErrorPage from './ErrorPage.svelte';
  import { describeError } from './describe-error.js';
  const t = useMessages(errorPage);

  /** Other attributes go to the root `<ErrorPage>`, which forwards them to its element. */
  interface Props extends Omit<ComponentProps<typeof ErrorPage>, 'onretry' | 'message' | 'title' | 'retryLabel' | 'minHeight' | 'alert' | 'class' | 'status' | 'inline' | 'hideActions' | 'children'> {
    /** Called by the retry button, e.g. `() => query.refetch()` or `invalidate`. Without it there is no button. */
    onretry?: () => void;
    /**
     * The failure (`query.error`): title, text and whether retry is offered then follow `error.status`
     * (401, 403, 404, other 4xx, 5xx), offline or a network failure. `error.userMessage`, when a string,
     * is the text shown; `error.message` never is.
     */
    error?: unknown;
    /** Replaces the default hint. */
    message?: string;
    /** Replaces the default title. */
    title?: string;
    /** Label of the retry button. */
    retryLabel?: string;
    /** Height of the content this replaces, any CSS length, so the page does not shift. */
    minHeight?: string;
    /** `role="alert"`: the error appeared after an interaction. */
    alert?: boolean;
    class?: string;
  }

  let { onretry, message, title, retryLabel, minHeight, alert = false, error, class: className = '', ...rest }: Props = $props();

  const copy = $derived.by(() => {
    const m = t().errorPage;
    if (error === undefined || error === null)
      return { title: m.queryTitle, hint: m.queryHint, retryable: true };
    const { kind, retryable, sentence } = describeError(error);
    const said =
      kind === 'forbidden' ? { title: m.noAccessTitle, hint: m.noAccessHint }
      : kind === 'rejected' || kind === 'unknown' ? { title: m.queryTitle, hint: m.kinds[kind] }
      : m.kinds[kind];
    return { title: said.title, hint: sentence ?? said.hint, retryable };
  });

  $effect(() => {
    if (!alert) announce(title ?? copy.title);
  });
</script>

<ErrorPage {...rest}
  {error}
  status={null}
  inline
  hideActions
  onretry={copy.retryable ? onretry : undefined}
  {retryLabel}
  {minHeight}
  {alert}
  title={title ?? copy.title}
  message={message ?? copy.hint}
  class={className}
/>
