<script lang="ts" module>
  /** The final shape of the content, as `kind:count`: `list:5` rows, `record:4` label/value rows, `cards:3` cards. */
  export type BoundaryShape = `list:${number}` | `record:${number}` | `cards:${number}`;
</script>

<script lang="ts" generics="T">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { untrack } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { boundary } from '../../i18n/groups/boundary.js';
  import { spinner } from '../../i18n/groups/spinner.js';
  import { errorPage } from '../../i18n/groups/errorPage.js';
  import { announce } from '../../utils/announce.js';
  import { devWarn } from '../../utils/dev-warn.js';
  import type { Resource } from '../../resource/resource.svelte.js';
  import BoundarySkeleton from './BoundarySkeleton.svelte';
  import BoundaryStale from './BoundaryStale.svelte';
  import './boundary.css';
  import { boundarySource, type BoundaryQuery } from './boundary-source.js';
  import EmptyState from '../EmptyState/EmptyState.svelte';
  import QueryError from '../ErrorPage/QueryError.svelte';
  const t = useMessages(boundary);
  const ts = useMessages(spinner);
  const te = useMessages(errorPage);

  /**
   * Boundary: draws every state of a load (`createResource` or a query result: loading, ready, empty, error) in one region, so a screen
   * cannot ship without its empty and error states.
   *
   * - While the first load runs the region is `aria-busy` and holds the FINAL geometry: a skeleton built from the
   *   declared `shape` (never a viewport height), invisible until `delay` (1 s, no progress under about 1 s;
   *   Miller 1968, Card et al. 1991), then visible. Replacing it with the content moves nothing.
   * - A reload that already has data keeps showing it (busy, no skeleton).
   * - `empty` and `error` are announced through `announce()`. The defaults are an `EmptyState` and a
   *   `QueryError` with a retry button.
   * - A collection without an `empty` snippet warns in development.
   *
   *   const invoices = createResource((signal) => fetch("/api/invoices", { signal }).then((r) => r.json()));
   *
   *   <Boundary resource={invoices} shape="list:5">
   *     {#snippet empty()}<EmptyState title="No invoices yet" />{/snippet}
   *     {#snippet children(rows)}<InvoiceTable {rows} />{/snippet}
   *   </Boundary>
   *
   * For content that suspends on `await` use `LoadingBoundary`; Boundary follows a resource you own.
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class' | 'resource' | 'aria-busy' | 'aria-label' | 'role'> {
    /** What to draw: a `createResource(...)`. Pass this or `query`. */
    resource?: Resource<T>;
    /**
     * What to draw, from any loader with `data`, `error`, `isPending` and `refetch()` (a TanStack Query
     * result as it is). Data on screen stays while it refetches and when a refetch fails.
     */
    query?: BoundaryQuery<T>;
    /** With `query`: true when the data has nothing to show. @default an empty array, `Set` or `Map` */
    emptyWhen?: (data: T) => boolean;
    /** Title of the default error state: what could not be loaded. */
    errorTitle?: string;
    /** The content, given the data. */
    children: Snippet<[T]>;
    /** Final shape of the content, so the skeleton has its geometry. @default "list:3" */
    shape?: BoundaryShape;
    /** Replaces the skeleton. It is still hidden until `delay`, so give it the geometry of the content. */
    loading?: Snippet;
    /** The resource is a collection (or `isEmpty` says so) and holds nothing. Without it a collection warns in dev. */
    empty?: Snippet;
    /** A failed load. Gets the error and `retry`. Default: `QueryError` for that error. */
    error?: Snippet<[unknown, () => void]>;
    /** Wait this long (ms) before the skeleton shows. @default 1000 */
    delay?: number;
    /** Accessible name of the busy region. Default: a localised "Loading…". */
    label?: string;
    /** Title of the default empty state and the message announced when the resource is empty. */
    emptyLabel?: string;
    class?: string;
  }

  let {
    resource,
    query,
    emptyWhen,
    errorTitle,
    children,
    shape = 'list:3',
    loading,
    empty,
    error,
    delay = 1000,
    label,
    emptyLabel,
    class: className = '',
    ...rest
  }: Props = $props();

  const source = $derived(boundarySource(resource, query, emptyWhen));
  const retry = () => void (query ? query.refetch() : resource?.reload());

  const phase = $derived(source.state);
  // A reload with data in hand keeps the data on screen.
  const kept = $derived(phase === 'loading' && source.data !== undefined);
  const view = $derived(
    phase === 'error' ? 'error'
    : kept ? (source.empty ? 'empty' : 'ready')
    : phase === 'loading' ? 'loading'
    : phase === 'empty' ? 'empty'
    : phase === 'ready' ? 'ready'
    : 'idle'
  );
  const busy = $derived(phase === 'loading');

  // A failed refresh keeps the data: a quiet line says how old it is.
  const stale = $derived(source.stale && (view === 'ready' || view === 'empty'));

  // Entering `empty` (and a custom `error`, whose snippet may not speak) is spoken once. The default
  // QueryError announces itself.
  $effect(() => {
    if (view === 'empty') announce(untrack(() => emptyLabel ?? t().boundary.emptyTitle));
    else if (view === 'error' && untrack(() => error)) announce(untrack(() => te().errorPage.queryTitle));
  });

  $effect(() => {
    if ((view === 'ready' || view === 'empty') && source.collection && !empty) {
      devWarn(
        'boundary-empty',
        'Boundary: a collection has no `empty` snippet. Give it one (an EmptyState with the next step), or pass `isEmpty: false` to createResource if it can never be empty.'
      );
    }
  });
</script>

<div {...rest}
  class="ca-boundary {className}"
  aria-busy={busy ? 'true' : undefined}
  aria-label={view === 'loading' ? (label ?? ts().spinner.label) : undefined}
  role={view === 'loading' ? 'group' : undefined}
  data-state={view}
>
  {#if view === 'loading'}
    <BoundarySkeleton {shape} {loading} {delay} />
  {:else if view === 'error'}
    {#if error}
      {@render error(source.error, retry)}
    {:else}
      <QueryError error={query ? source.error : undefined} title={errorTitle} onretry={retry} />
    {/if}
  {:else if view === 'empty'}
    {#if empty}
      {@render empty()}
    {:else}
      <EmptyState role="group" title={emptyLabel ?? t().boundary.emptyTitle} />
    {/if}
  {:else if view === 'ready'}
    {@render children(source.data as T)}
  {/if}
  {#if stale}<BoundaryStale since={source.updatedAt} onretry={retry} />{/if}
</div>
