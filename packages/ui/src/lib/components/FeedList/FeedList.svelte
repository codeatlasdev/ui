<script lang="ts" generics="T">
  import type { HTMLAttributes } from 'svelte/elements';
  import { onDestroy, untrack, type Snippet } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { feedList } from '../../i18n/groups/feedList.js';
  import { announce } from '../../utils/announce.js';
  import { scrollFocusable } from '../../actions/scroll-focusable.js';
  import NewItemsPill from '../NewItemsPill/NewItemsPill.svelte';
  import Spinner from '../Spinner/Spinner.svelte';
  import './feed-list.css';
  import { feedSelect } from './feed-select.svelte.js';
  import { provideFeedOption } from './feed-option.js';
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

<div {...rest} class="ca-feed-list {className}" style="--ca-feed-list-h:{height}{style ? `; ${style}` : ''}">
  <div class="ca-feed-list__frame">
    <!-- A feed is a Tab stop only while it overflows (scrollFocusable); a listbox always is. -->
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div
      bind:this={scroller}
      class="ca-feed-list__scroller"
      data-frame={frame ? undefined : 'none'}
      role={selectable ? 'listbox' : 'feed'}
      aria-label={label}
      aria-busy={loadingMore}
      {onscroll}
      {...selectable ? select.box() : {}}
      {@attach (node) => (selectable ? undefined : scrollFocusable()(node))}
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
    <NewItemsPill class="ca-feed-list__pill" count={held.size} onclick={toTop} />
  </div>
</div>
