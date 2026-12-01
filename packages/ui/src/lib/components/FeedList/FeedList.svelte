<script lang="ts" generics="T">
  import type { HTMLAttributes } from 'svelte/elements';
  import type { Snippet } from 'svelte';
  import { onDestroy, untrack } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { feedList } from '../../i18n/groups/feedList.js';
  import { announce } from '../../utils/announce.js';
  import { scrollFocusable } from '../../actions/scroll-focusable.js';
  import NewItemsPill from '../NewItemsPill/NewItemsPill.svelte';
  import Spinner from '../Spinner/Spinner.svelte';
  const t = useMessages(feedList);

  /**
   * FeedList: a newest-first feed (`role="feed"`) that never moves under the reader.
   *
   * - Items that arrive while the reader is scrolled away from the top wait in a buffer. Nothing shifts; a
   *   `NewItemsPill` counts them, and pressing it inserts them and scrolls to the top. At the top (or with
   *   `buffer={false}`) they are inserted at once. Scrolling back to the top lets the buffer in.
   * - Each item is an `<article>` with `aria-posinset` and `aria-setsize` (`total`, else the loaded count, `-1`
   *   while `hasMore`). A batch of arrivals is announced once, politely.
   * - The next page is requested only when the end of the feed reaches the viewport (`onloadmore`), never while
   *   `loadingMore`.
   *
   *   <FeedList items={posts} getKey={(p) => p.id} label="Team feed" hasMore={next} onloadmore={fetchMore}>
   *     {#snippet item(post)}<PostCard {post} />{/snippet}
   *   </FeedList>
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
    /** Every item received, newest first. Prepend new arrivals; append older pages. */
    items: readonly T[];
    /** One item, rendered inside an `<article>`. */
    item: Snippet<[T, number]>;
    /** Stable key per item. Required: arrivals are told apart from the rest by key. */
    getKey: (item: T) => string | number;
    /** Accessible name of the feed. */
    label: string;
    /** Size of the whole feed when the server knows it (`aria-setsize`). */
    total?: number;
    /** More pages exist after the last item. */
    hasMore?: boolean;
    /** A page is loading: shows a spinner and holds `onloadmore`. */
    loadingMore?: boolean;
    /** The end of the feed is in view and `hasMore`: fetch the next page. */
    onloadmore?: () => void;
    /** Hold arrivals while the reader is away from the top. `false` inserts them at once. @default true */
    buffer?: boolean;
    /** Height of the scrolling area (any CSS length). @default '32rem' */
    height?: string;
    /** Quiet period before a batch of arrivals is announced, in ms. @default 600 */
    announceDelay?: number;
    /** Shown while there are no items. */
    empty?: Snippet;
    class?: string;
  }

  let {
    items,
    item,
    getKey,
    label,
    total,
    hasMore = false,
    loadingMore = false,
    onloadmore,
    buffer = true,
    height = '32rem',
    announceDelay = 600,
    empty,
    class: className = '',
    ...rest
  }: Props = $props();

  /** Distance from the top, in px, that still counts as "at the top". */
  const NEAR_TOP = 24;

  let scroller = $state<HTMLElement | null>(null);
  let sentinel = $state<HTMLElement | null>(null);
  let atTop = $state(true);
  /** Keys held back while the reader is away from the top. */
  let held = $state.raw<ReadonlySet<string | number>>(new Set());
  // Keys that were ever on screen: what is not in it, at the head of `items`, is an arrival.
  const seen = new Set<string | number>(untrack(() => items.map(getKey)));
  let pending = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const shown = $derived(held.size ? items.filter((row) => !held.has(getKey(row))) : items);
  const setSize = $derived(total ?? (hasMore ? -1 : shown.length));

  function onscroll() {
    if (!scroller) return;
    atTop = scroller.scrollTop <= NEAR_TOP;
  }

  function release() {
    if (held.size) held = new Set();
  }

  function toTop() {
    release();
    if (scroller) scroller.scrollTop = 0;
    atTop = true;
  }

  // Arrivals: the keys at the head of `items` that were never shown. Held while away from the top, else shown.
  $effect(() => {
    const rows = items;
    untrack(() => {
      // Live geometry, not `atTop`: that follows the scroll event, which lands a frame after the scroll itself.
      const away = buffer && !!scroller && scroller.scrollTop > NEAR_TOP;
      const arrived: (string | number)[] = [];
      for (const row of rows) {
        const key = getKey(row);
        if (seen.has(key)) break;
        arrived.push(key);
      }
      for (const row of rows) seen.add(getKey(row));
      if (arrived.length) {
        pending += arrived.length;
        clearTimeout(timer);
        timer = setTimeout(() => {
          announce(t().feedList.newItems(String(pending), pending));
          pending = 0;
        }, announceDelay);
      }
      const gone = new Set(rows.map(getKey));
      const next = new Set([...held].filter((k) => gone.has(k)));
      if (away) for (const key of arrived) next.add(key);
      held = next;
    });
  });

  // Back at the top (or buffering turned off): let the buffer in.
  $effect(() => {
    if (atTop || !buffer) untrack(release);
  });

  // The end of the feed in view asks for the next page; re-armed whenever what could change the answer does, so a
  // page that leaves the end still in view asks again.
  $effect(() => {
    void [shown.length, hasMore, loadingMore];
    if (!scroller || !sentinel || !hasMore) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !loadingMore) onloadmore?.();
      },
      { root: scroller }
    );
    io.observe(sentinel);
    return () => io.disconnect();
  });

  onDestroy(() => clearTimeout(timer));
</script>

<div {...rest} class="ca-feed-list {className}">
  <div class="ca-feed-list__frame">
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div
      bind:this={scroller}
      class="ca-feed-list__scroller"
      role="feed"
      aria-label={label}
      aria-busy={loadingMore}
      style="--ca-feed-list-h:{height}"
      {onscroll}
      use:scrollFocusable
    >
      {#each shown as row, i (getKey(row))}
        <article class="ca-feed-list__item" aria-posinset={i + 1} aria-setsize={setSize}>
          {@render item(row, i)}
        </article>
      {/each}
      {#if shown.length === 0}
        <div class="ca-feed-list__empty">
          {#if empty}{@render empty()}{:else}{t().feedList.empty}{/if}
        </div>
      {/if}
      <div bind:this={sentinel} class="ca-feed-list__end" aria-hidden="true">
        {#if loadingMore}<Spinner size={20} role="presentation" aria-hidden="true" />{/if}
      </div>
    </div>
    <NewItemsPill class="ca-feed-list__pill" count={held.size} onclick={toTop} />
  </div>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-feed-list { min-width: 0; }

    .ca-feed-list__frame { position: relative; }

    .ca-feed-list__scroller {
      height: var(--ca-feed-list-h);
      overflow-y: auto;
      overscroll-behavior-y: contain;
      /* The browser keeps the viewport still when items land above it; the buffer means none do while scrolled. */
      overflow-anchor: auto;
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      border-radius: var(--ca-radius-lg);
    }

    .ca-feed-list__item {
      padding: var(--ca-space-3) var(--ca-space-4);
      border-bottom: var(--ca-border-width) solid var(--ca-outline-subtle);
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-primary);
    }

    .ca-feed-list__empty {
      display: grid;
      place-items: center;
      padding: var(--ca-space-6);
      color: var(--ca-text-secondary);
      font-size: var(--ca-font-size-body2);
    }

    .ca-feed-list__end {
      display: flex;
      justify-content: center;
      min-height: var(--ca-space-1);
      padding: var(--ca-space-2) 0;
    }

    .ca-feed-list__frame > :global(.ca-feed-list__pill) {
      position: absolute;
      inset-block-start: var(--ca-space-3);
      inset-inline-start: 50%;
      transform: translateX(-50%);
    }
}
</style>
