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
  import EmptyState from '../EmptyState/EmptyState.svelte';
  import QueryError from '../ErrorPage/QueryError.svelte';
  import Skeleton from '../Skeleton/Skeleton.svelte';
  const t = useMessages(boundary);
  const ts = useMessages(spinner);
  const te = useMessages(errorPage);

  /**
   * Boundary: draws every state of a `createResource` (loading, ready, empty, error) in one region, so a screen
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
    /** What to draw: a `createResource(...)`. */
    resource: Resource<T>;
    /** The content, given the data. */
    children: Snippet<[T]>;
    /** Final shape of the content, so the skeleton has its geometry. @default "list:3" */
    shape?: BoundaryShape;
    /** Replaces the skeleton. It is still hidden until `delay`, so give it the geometry of the content. */
    loading?: Snippet;
    /** The resource is a collection (or `isEmpty` says so) and holds nothing. Without it a collection warns in dev. */
    empty?: Snippet;
    /** A failed load. Gets the error and `retry`. Default: `QueryError` with a retry button. */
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

  const phase = $derived(resource.state);
  // A reload with data in hand keeps the data on screen.
  const kept = $derived(phase === 'loading' && resource.data !== undefined);
  const view = $derived(
    phase === 'error' ? 'error'
    : kept ? (resource.empty ? 'empty' : 'ready')
    : phase === 'loading' ? 'loading'
    : phase === 'empty' ? 'empty'
    : phase === 'ready' ? 'ready'
    : 'idle'
  );
  const busy = $derived(phase === 'loading');

  const parsed = $derived.by(() => {
    const m = /^(list|record|cards):(\d{1,3})$/.exec(shape);
    if (!m || Number(m[2]) < 1) {
      devWarn(`boundary-shape:${shape}`, `Boundary: shape "${shape}" is not \`list:N\`, \`record:N\` or \`cards:N\`; using "list:3".`);
      return { kind: 'list' as const, count: 3 };
    }
    return { kind: m[1] as 'list' | 'record' | 'cards', count: Number(m[2]) };
  });

  // The skeleton shows only after `delay`: under about 1 s a progress indicator is noise.
  let shown = $state(false);
  $effect(() => {
    if (view !== 'loading') {
      shown = false;
      return;
    }
    if (delay <= 0) {
      shown = true;
      return;
    }
    const timer = setTimeout(() => (shown = true), delay);
    return () => clearTimeout(timer);
  });

  // Entering `empty` (and a custom `error`, whose snippet may not speak) is spoken once. The default
  // QueryError announces itself.
  $effect(() => {
    if (view === 'empty') announce(untrack(() => emptyLabel ?? t().boundary.emptyTitle));
    else if (view === 'error' && untrack(() => error)) announce(untrack(() => te().errorPage.queryTitle));
  });

  $effect(() => {
    if ((view === 'ready' || view === 'empty') && resource.collection && !empty) {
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
    <div class="ca-boundary__loading" data-shown={shown}>
      {#if loading}
        {@render loading()}
      {:else if parsed.kind === 'cards'}
        <div class="ca-boundary__cards">
          {#each { length: parsed.count } as _, i (i)}
            <Skeleton variant="rounded" height="var(--ca-boundary-card, 10rem)" />
          {/each}
        </div>
      {:else}
        <div class="ca-boundary__list">
          {#each { length: parsed.count } as _, i (i)}
            {#if parsed.kind === 'record'}
              <div class="ca-boundary__record-row">
                <Skeleton variant="rounded" height="var(--ca-boundary-row, 3rem)" />
                <Skeleton variant="rounded" height="var(--ca-boundary-row, 3rem)" />
              </div>
            {:else}
              <Skeleton variant="rounded" height="var(--ca-boundary-row, 3rem)" />
            {/if}
          {/each}
        </div>
      {/if}
    </div>
  {:else if view === 'error'}
    {#if error}
      {@render error(resource.error, () => void resource.reload())}
    {:else}
      <QueryError onretry={() => void resource.reload()} />
    {/if}
  {:else if view === 'empty'}
    {#if empty}
      {@render empty()}
    {:else}
      <EmptyState role="group" title={emptyLabel ?? t().boundary.emptyTitle} />
    {/if}
  {:else if view === 'ready'}
    {@render children(resource.data as T)}
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-boundary { display: block; }
    /* Space is reserved from the first frame; only the paint waits for `delay`. */
    .ca-boundary__loading[data-shown='false'] { visibility: hidden; }
    .ca-boundary__list,
    .ca-boundary__cards { display: grid; gap: var(--ca-boundary-gap, var(--ca-space-2)); }
    .ca-boundary__cards { grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr)); }
    .ca-boundary__record-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: var(--ca-boundary-gap, var(--ca-space-2)); }
}
</style>
