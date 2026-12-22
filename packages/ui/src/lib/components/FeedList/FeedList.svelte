<script lang="ts" generics="T">
  import type { HTMLAttributes } from 'svelte/elements';
  import { flushSync, untrack, type Snippet } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { feedList } from '../../i18n/groups/feedList.js';
  import { announce } from '../../utils/announce.js';
  import { scrollFocusable } from '../../actions/scroll-focusable.js';
  import NewItemsPill from '../NewItemsPill/NewItemsPill.svelte';
  import Spinner from '../Spinner/Spinner.svelte';
  import './feed-list.css';
  import { feedSelect } from './feed-select.svelte.js';
  import { provideFeedOption } from './feed-option.js';
  import { feedArrivals } from './feed-arrivals.svelte.js';
  import { away, followPage, toStart, watchEnd } from './feed-scroll.js';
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
   * - `selectable`: a selection control (a conversation list) instead of a feed: `role="listbox"` of `option`s, the
   *   arrows, Home and End move the active row (`aria-activedescendant`), Enter or a click selects it
   *   (`bind:selected`, `onselect`). The active row follows its item when arrivals are let in above it.
   * - `scroll="page"`: no scroller or frame of its own, the feed grows with the page. The end is watched against
   *   what scrolls the page, and "away from the top" means its top passed under `--ca-sticky-top`.
   *
   *   <FeedList items={posts} getKey={(p) => p.id} label="Team feed" hasMore={next} onloadmore={fetchMore}>
   *     {#snippet item(post)}<PostCard {post} />{/snippet}
   *   </FeedList>
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'onselect'> {
    /** Every item received, newest first. Prepend new arrivals; append older pages. */
    items: readonly T[];
    /** One item, rendered inside an `<article>` (an `option` when `selectable`). Nothing interactive inside an option; a `ConversationItem` there draws the row only. */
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
    /**
     * What scrolls. `list`: the feed scrolls inside its `height`. `page`: it grows with the page, with no scroller
     * or frame of its own (`height` and `frame` do nothing). @default 'list'
     */
    scroll?: 'list' | 'page';
    /** How far ahead of the end `onloadmore` fires, as `IntersectionObserver` takes it (`'400px'`). @default '0px' */
    rootMargin?: string;
    /** Height of the list (any CSS length); `100%` fills a pane that has a height. @default '32rem' */
    height?: string;
    /** Quiet period before a batch of arrivals is announced, in ms. @default 600 */
    announceDelay?: number;
    /** Shown while there are no items. */
    empty?: Snippet;
    /** A listbox to pick one item from (a conversation list) instead of a feed to read. @default false */
    selectable?: boolean;
    /** With `selectable`: key of the selected item, or `null`. Bindable. */
    selected?: string | number | null;
    /** With `selectable`: Enter or a click chose the item with this key (`selected` is already set). */
    onselect?: (key: string | number) => void;
    /** `false` drops the scroller's own border and radius, for a list inside a framed pane. @default true */
    frame?: boolean;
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
    scroll = 'list',
    rootMargin = '0px',
    height = '32rem',
    announceDelay = 600,
    empty,
    selectable = false,
    selected = $bindable(null),
    onselect,
    frame = true,
    class: className = '',
    style,
    ...rest
  }: Props = $props();

  provideFeedOption(() => selectable);
  const page = $derived(scroll === 'page');
  let scroller = $state<HTMLElement | null>(null);
  let sentinel = $state<HTMLElement | null>(null);
  let atTop = $state(true);
  const arrivals = feedArrivals({
    items: () => items,
    getKey: (row) => getKey(row),
    // Live geometry, not `atTop`: that follows the scroll event, which lands a frame after the scroll itself.
    hold: () => buffer && !!scroller && away(scroller, page),
    announce: (n) => announce(t().feedList.newItems(String(n), n)),
    delay: () => announceDelay,
  });

  const shown = $derived(arrivals.held.size ? items.filter((row) => !arrivals.held.has(getKey(row))) : items);
  const setSize = $derived(total ?? (hasMore ? -1 : shown.length));
  const uid = $props.id();
  const select = feedSelect({
    uid,
    rows: () => shown,
    getKey: (row) => getKey(row),
    selected: () => selected,
    choose: (key) => {
      selected = key;
      onselect?.(key);
    },
  });

  function onscroll() {
    if (scroller) atTop = !away(scroller, page);
  }

  function toTop() {
    arrivals.release();
    atTop = true;
    // The items are in before the scroll: the browser's scroll anchoring would otherwise move past them.
    flushSync();
    if (scroller) toStart(scroller, page);
  }

  // Back at the top (or buffering turned off): let the buffer in.
  $effect(() => {
    if (atTop || !buffer) untrack(arrivals.release);
  });

  // The end of the feed in view asks for the next page; re-armed whenever what could change the answer does, so a
  // page that leaves the end still in view asks again.
  $effect(() => {
    void [shown.length, hasMore, loadingMore];
    if (!scroller || !sentinel || !hasMore) return;
    return watchEnd(scroller, sentinel, page, rootMargin, () => {
      if (!loadingMore) onloadmore?.();
    });
  });
</script>

<div {...rest} class="ca-feed-list {className}" data-scroll={page ? 'page' : undefined} data-at-top={page && atTop ? '' : undefined} style="--ca-feed-list-h:{height}{style ? `; ${style}` : ''}">
  <div class="ca-feed-list__frame">
    <!-- A feed is a Tab stop only while it overflows (scrollFocusable); a listbox always is. -->
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div
      bind:this={scroller}
      class="ca-feed-list__scroller"
      data-frame={frame && !page ? undefined : 'none'}
      role={selectable ? 'listbox' : 'feed'}
      aria-label={label}
      aria-busy={loadingMore}
      {onscroll}
      {...selectable ? select.box() : {}}
      {@attach (node) => (selectable ? undefined : scrollFocusable()(node))}
      {@attach (node) => (page ? followPage(() => (atTop = !away(node, true))) : undefined)}
    >
      {#each shown as row, i (getKey(row))}
        {#if selectable}
          <!-- svelte-ignore a11y_interactive_supports_focus, a11y_click_events_have_key_events -->
          <div
            id={select.optionId(i)}
            role="option"
            class="ca-feed-list__item"
            aria-selected={getKey(row) === selected}
            aria-posinset={i + 1}
            aria-setsize={setSize}
            data-highlighted={select.isActive(i) ? '' : undefined}
            onclick={() => select.pick(i)}
          >{@render item(row, i)}</div>
        {:else}
          <article class="ca-feed-list__item" aria-posinset={i + 1} aria-setsize={setSize}>
            {@render item(row, i)}
          </article>
        {/if}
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
    <NewItemsPill class="ca-feed-list__pill" count={arrivals.held.size} onclick={toTop} />
  </div>
</div>
