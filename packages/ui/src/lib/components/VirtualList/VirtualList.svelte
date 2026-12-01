<script lang="ts" module>
  /** Where `scrollToKey` puts the row: the top edge, the middle, the bottom edge, or the least movement that shows it. */
  export type VirtualListAlign = 'start' | 'center' | 'end' | 'nearest';
  export interface VirtualListHandle {
    /**
     * Scrolls to the row with this key, even when it is far outside the rendered window or above rows
     * that were just prepended, and resolves `true` once it sits there (its measured height included).
     * Resolves `false` for a key that is not in the list and when the reader takes over (wheel, touch,
     * key, scrollbar) before it lands. `highlight` sets `data-ca-flash` on the row for a moment.
     * `smooth` eases over ~18 frames; it is ignored under `prefers-reduced-motion`.
     */
    scrollToKey(
      key: string | number,
      options?: { align?: VirtualListAlign; highlight?: boolean; smooth?: boolean }
    ): Promise<boolean>;
    /** Scrolls to the newest row and hands the tail back to `follow`. */
    scrollToBottom(options?: { smooth?: boolean }): Promise<void>;
    /** The reader is at the end of the list (the same state `onatbottomchange` reports). */
    isAtBottom(): boolean;
  }
</script>

<script lang="ts" generics="T">
  import type { Snippet } from 'svelte';
  import { onDestroy, tick, untrack } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { virtualList } from '../../i18n/groups/virtualList.js';
  import { announce } from '../../utils/announce.js';
  import { reducedMotion } from '../../stores/reduced-motion.svelte.js';
  const t = useMessages(virtualList);

  /**
   * VirtualList: a windowed list for long histories, with infinite "load older" at the TOP.
   *
   * - Windowing: only the rows in view (plus `overscan`) are in the DOM. Row heights are measured
   *   with a `ResizeObserver` and cached by key; until measured a row counts as `estimateSize`.
   * - History: scrolling within `loadThreshold` px of the top (or pressing the visible
   *   "Load older messages" button) calls `onloadmore`. When older rows are prepended the
   *   scroll position is anchored to the row the user was looking at, so nothing jumps.
   * - Tail: stays pinned to the newest row while the user is at the bottom (`follow`), like
   *   `LiveList`. Scrolling up pauses it.
   * - Screen readers: the scroller is a named, focusable region around a real list; every row
   *   carries `aria-setsize` / `aria-posinset`. Appended rows are announced politely as one
   *   batched count, never per row; prepended history is silent.
   *
   * Usage:
   *   <VirtualList items={messages} getKey={(m) => m.id} label="Messages" {hasMore} {loadingMore} onloadmore={loadOlder}>
   *     {#snippet item(m)}<Bubble {...m} />{/snippet}
   *   </VirtualList>
   */
  interface Props {
    /** Rows, oldest first. Prepend older history to it; append new messages to it. */
    items: readonly T[];
    /** One row. Rendered inside an `<li>`. */
    item: Snippet<[T, number]>;
    /** Stable key per row. Required: it anchors the scroll position when rows are prepended. */
    getKey: (item: T, index: number) => string | number;
    /**
     * Height in px assumed for a row until it has been measured: one number, or a function per row
     * for mixed content (a day separator, a bubble, an image), so the content height is right before
     * rows are measured and a scroll does not lose distance to re-measuring (#1046).
     */
    estimateSize?: number | ((item: T, index: number) => number);
    /** Heights by key from an earlier mount at the same width (see `onsizes`): known at once, never re-measured into a jump. */
    initialSizes?: ReadonlyMap<string | number, number>;
    /** Called with the measured heights by key after a batch of rows is measured: keep them to pass back as `initialSizes`. */
    onsizes?: (sizes: ReadonlyMap<string | number, number>) => void;
    /** Rows rendered beyond the viewport on each side. */
    overscan?: number;
    /**
     * While the list is idle (no scroll for 150 ms, and after mount), measure every row within this
     * many viewport heights above and below, a slice of rows per frame, then let them unmount: their
     * heights stay known, so the next gesture never re-measures into lost distance, even with one
     * `estimateSize` for mixed content (#1046). Any scroll pauses it. Default 0 (off): mounting rows
     * ahead loads their images and embeds, so the app opts in.
     */
    measureAhead?: number;
    /** Height of the scrolling area (any CSS length). */
    height?: string;
    /** Draw a border and radius around the scroller. Off by default: the surrounding screen frames the list. */
    bordered?: boolean;
    /** Accessible name of the scrolling region (required). */
    label: string;
    /** Stay pinned to the newest row while the user is at the bottom. */
    follow?: boolean;
    /** Older rows exist. Shows the "Load older" button and enables scroll-triggered loading. */
    hasMore?: boolean;
    /** Older rows are being fetched. Suppresses further `onloadmore` calls. */
    loadingMore?: boolean;
    /** Distance from the top, in px, that triggers `onloadmore`. */
    loadThreshold?: number;
    /** Fetch older rows. */
    onloadmore?: () => void | Promise<void>;
    /** Shown while there are no rows. */
    empty?: Snippet;
    /**
     * A divider before a row (a day, "New messages"), drawn by `separator`. Called with the previous row
     * (`undefined` before the first) and this one; return `true` to draw one. It lives inside the row it
     * precedes, so it is part of that row's measured height and of every offset, and `aria-setsize` /
     * `aria-posinset` count rows only. Give such rows a taller `estimateSize` to avoid a correction.
     */
    separated?: (prev: T | undefined, next: T) => boolean;
    /** Content of a separator. Needs `separated`. */
    separator?: Snippet<[prev: T | undefined, next: T]>;
    /**
     * Pins the separator of the group in view at the top while its rows scroll (a sticky day header). The
     * copy is `aria-hidden`, the real one stays in its row; the next group's separator pushes it away.
     */
    stickySeparators?: boolean;
    /** The reader reached or left the end of the list. At most once per frame; starts as `true`. */
    onatbottomchange?: (atBottom: boolean) => void;
    /** The first and last row (indexes into `items`) in view changed. At most once per frame. */
    onrangechange?: (range: { first: number; last: number }) => void;
    class?: string;
  }

  let {
    items,
    item,
    getKey,
    estimateSize = 56,
    initialSizes,
    onsizes,
    overscan = 6,
    measureAhead = 0,
    height = '24rem',
    bordered = false,
    label,
    follow = true,
    hasMore = false,
    loadingMore = false,
    loadThreshold = 120,
    onloadmore,
    empty,
    separated,
    separator,
    stickySeparators = false,
    onatbottomchange,
    onrangechange,
    class: className = '',
  }: Props = $props();

  /** Distance from the bottom, in px, that still counts as "at the bottom". */
  const STICK = 24;

  let scroller = $state<HTMLElement | null>(null);
  let scrollTop = $state(0);
  let viewport = $state(0);
  /** Bumped whenever a measured size changes, so offsets recompute. */
  let sizeVersion = $state(0);
  /** Measured height of the in-flow "load older" header; 0 while it is not rendered. */
  let headH = $state(0);
  let atBottom = true;

  /** Measured heights by key. Not reactive on purpose: `sizeVersion` signals changes. */
  const sizes = new Map<string | number, number>(untrack(() => initialSizes) ?? []);
  const estimate = (i: number) => (typeof estimateSize === 'function' ? estimateSize(items[i], i) : estimateSize);
  const observed = new Map<Element, string | number>();

  const keys = $derived(items.map((it, i) => getKey(it, i)));

  /**
   * `offsets[i]` is the top of row i in scroller coordinates (the header's height included);
   * `offsets[n]` the total content height.
   */
  const offsets = $derived.by(() => {
    sizeVersion;
    const out = new Array<number>(keys.length + 1);
    let y = headH;
    for (let i = 0; i < keys.length; i++) {
      out[i] = y;
      y += sizes.get(keys[i]) ?? estimate(i);
    }
    out[keys.length] = y;
    return out;
  });
  const total = $derived(offsets[offsets.length - 1] ?? 0);

  /** Index of the row containing `y` (last row whose top is <= y). */
  function indexAt(y: number, o: number[]) {
    let lo = 0;
    let hi = o.length - 2;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (o[mid] <= y) lo = mid;
      else hi = mid - 1;
    }
    return Math.max(lo, 0);
  }

  const range = $derived.by(() => {
    const n = keys.length;
    if (n === 0) return { start: 0, end: 0 };
    // Before the first measure the viewport is unknown: render a screenful of estimates.
    const vh = viewport || 600;
    const first = indexAt(scrollTop, offsets);
    const last = indexAt(scrollTop + vh, offsets);
    return {
      start: Math.max(0, first - overscan - ahead),
      end: Math.min(n, last + 1 + overscan + ahead),
    };
  });

  const rows = $derived(
    Array.from({ length: range.end - range.start }, (_, j) => {
      const i = range.start + j;
      const prev = i > 0 ? items[i - 1] : undefined;
      return { i, key: keys[i], it: items[i], prev, sep: !!separated && !!separator && separated(prev, items[i]), top: offsets[i] - headH };
    })
  );

  // ── Sticky separators ─────────────────────────────────────────────────────
  /** Index of the first row of every group (where `separated` says so). Only while pinning. */
  const heads = $derived.by(() => {
    const out: number[] = [];
    if (!stickySeparators || !separated || !separator) return out;
    for (let i = 0; i < items.length; i++) if (separated(i > 0 ? items[i - 1] : undefined, items[i])) out.push(i);
    return out;
  });
  /** Height of the last separator seen, to push the pinned one away and to leave room for it when jumping. */
  let sepH = 0;
  function measureSep(el: HTMLElement) {
    sepH = el.getBoundingClientRect().height;
  }
  /** The group head whose separator is pinned, and how far the next one has pushed it up. Null while its own is in view. */
  const pinned = $derived.by(() => {
    if (heads.length === 0 || keys.length === 0) return null;
    const t = indexAt(scrollTop, offsets);
    let lo = 0;
    let hi = heads.length - 1;
    if (heads[0] > t) return null;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (heads[mid] <= t) lo = mid;
      else hi = mid - 1;
    }
    const h = heads[lo];
    if (scrollTop <= offsets[h] + 0.5) return null;
    const next = heads[lo + 1];
    const push = next === undefined ? 0 : Math.min(0, offsets[next] - scrollTop - sepH);
    // Pushed out but for a sliver (a jump lands a fraction of a px short of the next group): nothing to show.
    if (sepH > 0 && push < 1 - sepH) return null;
    return { i: h, prev: h > 0 ? items[h - 1] : undefined, it: items[h], push };
  });

  // ── Measure ahead while idle (#1046) ──────────────────────────────────────
  /** Extra rows mounted on each side while warming; back to 0 once the band is measured. */
  let ahead = $state(0);
  const SLICE = 24;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  let warming = 0;
  /** Unmeasured rows exist between `a` and `b` (inclusive). */
  const unmeasured = (a: number, b: number) => {
    for (let i = a; i <= b; i++) if (!sizes.has(keys[i])) return true;
    return false;
  };
  function warm(run: number) {
    if (run !== warming || !scroller || keys.length === 0) return;
    const vh = viewport || 600;
    const top = scroller.scrollTop;
    const a = indexAt(Math.max(0, top - measureAhead * vh), offsets);
    const b = indexAt(top + vh + measureAhead * vh, offsets);
    const first = indexAt(top, offsets);
    const last = indexAt(top + vh, offsets);
    const need = Math.max(0, first - overscan - a, b - last - overscan);
    // Done, or the window already covers the band and some row there never got a height (hidden):
    // stop and let the window shrink back, the heights stay in the cache.
    if (!unmeasured(a, b) || ahead >= need) {
      ahead = 0;
      return;
    }
    ahead = Math.min(need, ahead + SLICE);
    // The rows mount and measure this frame; their batch flushes (one `sizeVersion++` with the anchor
    // restored) before the next slice is decided.
    requestAnimationFrame(() => requestAnimationFrame(() => warm(run)));
  }
  function scheduleWarm() {
    if (measureAhead <= 0) return;
    clearTimeout(idleTimer);
    warming++;
    idleTimer = setTimeout(() => warm(warming), 150);
  }

  // One observer for all rows; sizes are cached by key. Layout-affecting work is flushed in a
  // frame of its own so the observer callback never changes layout (no "loop" errors).
  let ro: ResizeObserver | undefined;
  let flushing = false;
  function flush() {
    if (flushing) return;
    flushing = true;
    requestAnimationFrame(() => {
      flushing = false;
      anchorBefore();
      sizeVersion++;
      void restoreAnchor();
      onsizes?.(sizes);
    });
  }
  function observer() {
    return (ro ??= new ResizeObserver((entries) => {
      let changed = false;
      for (const e of entries) {
        const key = observed.get(e.target);
        if (key === undefined) continue;
        const h = Math.round((e.borderBoxSize?.[0]?.blockSize ?? e.target.getBoundingClientRect().height) * 100) / 100;
        if (h > 0 && sizes.get(key) !== h) {
          sizes.set(key, h);
          changed = true;
        }
      }
      if (changed) flush();
    }));
  }

  /** Tracks the header's height so it shifts every row offset (it is content, not an overlay). */
  function measureHead(el: HTMLElement) {
    headH = el.getBoundingClientRect().height;
    const ho = new ResizeObserver(() => {
      headH = el.getBoundingClientRect().height;
    });
    ho.observe(el);
    return () => {
      ho.disconnect();
      headH = 0;
    };
  }

  function measure(el: HTMLElement, key: string | number) {
    observed.set(el, key);
    observer().observe(el);
    const h = el.getBoundingClientRect().height;
    if (h > 0 && sizes.get(key) !== h) {
      sizes.set(key, h);
      // Rows of the overscan are measured here and the observer then sees no change: without a
      // flush the offsets learnt them only when they crossed the viewport edge, mid-gesture (#1046).
      flush();
    }
    return () => {
      observer().unobserve(el);
      observed.delete(el);
    };
  }

  // Anchor: the first row at/after the viewport top and its distance from it. Restoring it after
  // any layout change above (prepend, a row above re-measuring) keeps the content still.
  let anchor: { key: string | number; delta: number; at: number } | null = null;
  let restoring = false;

  function anchorBefore(force = false) {
    if (!scroller || (restoring && !force) || keys.length === 0) return;
    // Read the DOM, not `scrollTop` state: a scroll event may not have been delivered yet.
    const top = scroller.scrollTop;
    const i = indexAt(top, offsets);
    anchor = { key: keys[i], delta: offsets[i] - top, at: top };
  }

  async function restoreAnchor() {
    if (!anchor || !scroller) return;
    const wanted = anchor;
    restoring = true;
    await tick();
    // A prepend landed while this restore waited for its tick and took a newer anchor (`force`): the
    // wanted one was taken against the old offsets and would drag the list to the old first row.
    // The newer anchor has its own restore queued, which owns `restoring` and `anchor` from here.
    if (anchor !== wanted) return;
    if (scroller) {
      const i = keys.indexOf(wanted.key);
      // `at` is where the scroll was when the anchor was taken (or where we last put it). Anywhere
      // else, the user scrolled while the restore was pending: their position wins (#544).
      const userMoved = Math.abs(scroller.scrollTop - wanted.at) > 1;
      if (i >= 0 && !userMoved && !(follow && atBottom)) {
        const next = offsets[i] - wanted.delta;
        if (Math.abs(next - scroller.scrollTop) > 0.5) scroller.scrollTop = next;
      }
      scrollTop = scroller.scrollTop;
    }
    restoring = false;
    anchor = null;
  }

  function nearBottom() {
    return !!scroller && scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <= STICK;
  }

  /** Where WE last put the scroll position; `pin()` compares against it to spot a scroll since. */
  let pinnedAt = -1;
  /** Set by `pin()` around its own write; consumed by the scroll event that write fires. */
  let selfScroll = false;

  function onscroll() {
    if (!scroller) return;
    scrollTop = scroller.scrollTop;
    // `pin()`'s own write echoes one scroll event: ignore it while it still lands at the end. Any
    // other event is the user, wherever it lands (even back on the offset `pin()` wrote, #1033).
    const echo = selfScroll;
    selfScroll = false;
    if (!(echo && nearBottom())) atBottom = nearBottom();
    maybeLoad();
    scheduleWarm();
    scheduleReport();
  }

  function maybeLoad() {
    if (!scroller || !hasMore || loadingMore || !onloadmore) return;
    if (scroller.scrollTop <= loadThreshold) requestMore();
  }

  /** One call per page: re-armed when `loadingMore` ends or the items change. */
  let requested = false;
  function requestMore() {
    if (requested || !onloadmore) return;
    requested = true;
    void onloadmore();
  }

  /** Pin to the tail, unless the user has scrolled away since the pin was queued. */
  function pin() {
    if (!scroller || !atBottom || !follow) return;
    // The user may have scrolled since `atBottom` was last computed: trust the DOM.
    if (pinnedAt >= 0 && Math.abs(scroller.scrollTop - pinnedAt) > 1 && !nearBottom()) {
      atBottom = false;
      return;
    }
    const before = scroller.scrollTop;
    scroller.scrollTop = scroller.scrollHeight;
    // No offset change, no scroll event: a flag set now would swallow the user's next scroll.
    if (scroller.scrollTop !== before) selfScroll = true;
    pinnedAt = scroller.scrollTop;
    scrollTop = pinnedAt;
  }

  // ── Reports: at-bottom and in-view range, once per frame ────────────────────
  let reportQueued = false;
  let lastBottom = true;
  let lastFirst = -1;
  let lastLast = -1;
  /** Following the tail counts as at the bottom while a new row waits for its pin. */
  const bottomNow = () => (follow && atBottom) || nearBottom();
  function scheduleReport() {
    if (reportQueued || (!onatbottomchange && !onrangechange)) return;
    reportQueued = true;
    requestAnimationFrame(report);
  }
  function report() {
    reportQueued = false;
    if (!scroller || keys.length === 0) return;
    const b = bottomNow();
    if (b !== lastBottom) {
      lastBottom = b;
      onatbottomchange?.(b);
    }
    const top = scroller.scrollTop;
    const first = indexAt(top, offsets);
    const last = Math.max(first, indexAt(top + scroller.clientHeight - 1, offsets));
    if (first !== lastFirst || last !== lastLast) {
      lastFirst = first;
      lastLast = last;
      onrangechange?.({ first, last });
    }
  }

  // ── Imperative scroll ─────────────────────────────────────────────────────
  /** Each call takes the next number; a reader's wheel/touch/key bumps it, which ends the call in flight. */
  let jumpToken = 0;
  let flashKey = $state<string | number | undefined>(undefined);
  let flashTimer: ReturnType<typeof setTimeout> | undefined;
  const cancelJump = () => {
    jumpToken++;
  };
  const frames = (n: number) =>
    new Promise<void>((resolve) => {
      let k = 0;
      const step = () => (++k >= n ? resolve() : requestAnimationFrame(step));
      requestAnimationFrame(step);
    });
  /** Writes the scroll position at once and takes `atBottom` from it, so a pin queued before the scroll event cannot undo a jump up. */
  function setTop(y: number) {
    if (!scroller) return;
    const max = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    scroller.scrollTo({ top: Math.min(Math.max(0, y), max), behavior: 'instant' });
    scrollTop = scroller.scrollTop;
    atBottom = nearBottom();
  }
  /** Eases from here to `target()` (re-read every frame: rows measure on the way) in 18 frames. */
  function ease(target: () => number, token: number) {
    return new Promise<void>((resolve) => {
      const from = scroller?.scrollTop ?? 0;
      let k = 0;
      const step = () => {
        if (token !== jumpToken || !scroller) return resolve();
        const p = Math.min(1, ++k / 18);
        setTop(from + (target() - from) * (1 - (1 - p) ** 3));
        if (p < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }
  /** A row inside a group is not under its own separator: leave room for the pinned copy above it. */
  const pinRoom = (i: number) => (stickySeparators && heads.length > 0 && !heads.includes(i) ? sepH : 0);
  function wantTop(i: number, align: VirtualListAlign) {
    const el = scroller as HTMLElement;
    const vh = el.clientHeight;
    const rowTop = offsets[i];
    const h = sizes.get(keys[i]) ?? estimate(i);
    const start = rowTop - pinRoom(i);
    if (align === 'center') return rowTop + h / 2 - vh / 2;
    if (align === 'end') return rowTop + h - vh;
    if (align === 'nearest') {
      if (start < el.scrollTop) return start;
      if (rowTop + h > el.scrollTop + vh) return rowTop + h - vh;
      return el.scrollTop;
    }
    return start;
  }
  const settled = () => !flushing && !restoring;

  export async function scrollToKey(
    key: string | number,
    { align = 'start', highlight = false, smooth = false }: { align?: VirtualListAlign; highlight?: boolean; smooth?: boolean } = {}
  ): Promise<boolean> {
    if (!scroller || !keys.includes(key)) return false;
    const token = ++jumpToken;
    clearTimeout(flashTimer);
    flashKey = undefined;
    // Rows between here and there are estimates until they mount: jump, let them measure, correct, repeat.
    for (let pass = 0; pass < 10; pass++) {
      const i = keys.indexOf(key);
      if (i < 0 || !scroller) return false;
      if (pass === 0 && smooth && !reducedMotion.value) {
        await ease(() => wantTop(Math.max(0, keys.indexOf(key)), align), token);
      } else {
        setTop(wantTop(i, align));
      }
      await frames(3);
      await tick();
      if (token !== jumpToken || !scroller) return false;
      const j = keys.indexOf(key);
      if (j < 0) return false;
      if (sizes.has(key) && settled() && Math.abs(wantTop(j, align) - scroller.scrollTop) <= 1) break;
    }
    if (highlight) {
      await tick();
      flashKey = key;
      flashTimer = setTimeout(() => (flashKey = undefined), 1600);
    }
    scheduleReport();
    return true;
  }

  export async function scrollToBottom({ smooth = false }: { smooth?: boolean } = {}): Promise<void> {
    if (!scroller) return;
    const token = ++jumpToken;
    const end = () => Math.max(0, (scroller?.scrollHeight ?? 0) - (scroller?.clientHeight ?? 0));
    for (let pass = 0; pass < 10; pass++) {
      if (pass === 0 && smooth && !reducedMotion.value) await ease(end, token);
      else setTop(end());
      await frames(3);
      await tick();
      if (token !== jumpToken || !scroller) return;
      if (settled() && Math.abs(end() - scroller.scrollTop) <= 1) break;
    }
    // The tail is the reader's again: `follow` keeps it there as rows arrive.
    atBottom = true;
    pinnedAt = scroller?.scrollTop ?? -1;
    scheduleReport();
  }

  export function isAtBottom() {
    return bottomNow();
  }

  // Track the viewport height.
  $effect(() => {
    const el = scroller;
    if (!el) return;
    viewport = el.clientHeight;
    const vo = new ResizeObserver(() => {
      viewport = el.clientHeight;
    });
    vo.observe(el);
    return () => vo.disconnect();
  });

  // Initial scroll: the bottom (newest), once the first rows are measured. Also re-armed when the
  // list is replaced by a different one (#865).
  let started = $state(false);
  $effect(() => {
    if (started || !scroller || keys.length === 0) return;
    started = true;
    queueMicrotask(pin);
    requestAnimationFrame(pin);
    scheduleWarm();
  });

  // Items changed: detect prepend (previous first key now at k > 0) and append, before paint.
  let prevKeys: (string | number)[] = untrack(() => keys.slice());
  let prevOffsets: number[] = untrack(() => offsets.slice());
  let announced = untrack(() => keys.length);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pendingAppended = 0;

  $effect.pre(() => {
    const next = keys;
    const nextOffsets = offsets;
    untrack(() => {
      const before = prevKeys;
      const beforeOffsets = prevOffsets;
      prevKeys = next.slice();
      prevOffsets = nextOffsets.slice();
      if (before.length === 0 || next.length === 0 || before === next) return;

      // A different list (the previous first row is gone, so it is neither a prepend nor an
      // append): forget the old list's scroll state and measurements and open at the end, like a
      // fresh mount.
      if (!next.includes(before[0])) {
        sizes.clear();
        // Heights the caller kept for this list (the same conversation reopened) stay known.
        for (const [k, h] of untrack(() => initialSizes) ?? []) sizes.set(k, h);
        atBottom = true;
        pinnedAt = -1;
        selfScroll = false;
        anchor = null;
        restoring = false;
        scrollTop = 0;
        started = false;
        pendingAppended = 0;
        announced = next.length;
        return;
      }

      const k = next.indexOf(before[0]);
      const prepended = k > 0 ? k : 0;
      const appended = Math.max(0, next.length - prepended - before.length);

      if (prepended > 0 && scroller) {
        // The row that was first is now at `k`: shift by how far it moved down.
        const shift = nextOffsets[k] - beforeOffsets[0];
        if (shift !== 0) {
          const target = scroller.scrollTop + shift;
          scroller.scrollTop = target;
          scrollTop = target;
        }
        // Rows above are estimates until measured: re-anchor once they are.
        anchorBefore(true);
        requestAnimationFrame(() => void restoreAnchor());
      }

      if (appended > 0) {
        queueMicrotask(pin);
        requestAnimationFrame(pin);
        pendingAppended += appended;
        clearTimeout(timer);
        timer = setTimeout(() => {
          const n = pendingAppended;
          pendingAppended = 0;
          announced = next.length;
          if (n > 0) announce(t().virtualList.items(n));
        }, 600);
      }
    });
  });

  // A page finished (loadingMore ended, or rows arrived): re-arm, and ask again if the user is
  // still at the top. Skipped on mount so nothing loads before the user gets near the top.
  let rearmed = false;
  $effect(() => {
    const busy = loadingMore;
    items.length;
    if (busy) return;
    untrack(() => {
      requested = false;
      if (!rearmed) {
        rearmed = true;
        return;
      }
      requestAnimationFrame(() => maybeLoad());
    });
  });

  // Keep the pinned tail pinned when a measured size changes at the bottom.
  $effect(() => {
    sizeVersion;
    total;
    untrack(() => {
      if (started) queueMicrotask(pin);
    });
  });

  // Tell the app when the geometry moved: rows measured, the list grew, the viewport resized.
  $effect(() => {
    sizeVersion;
    total;
    viewport;
    keys.length;
    untrack(scheduleReport);
  });

  function loadOlder() {
    requested = false;
    requestMore();
  }

  onDestroy(() => {
    clearTimeout(timer);
    clearTimeout(idleTimer);
    clearTimeout(flashTimer);
    jumpToken++;
    warming++;
    ro?.disconnect();
  });
</script>

<div class="ca-virtual-list {className}" class:ca-virtual-list--bordered={bordered} style="--ca-virtual-list-h:{height}">
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
  <div
    bind:this={scroller}
    class="ca-virtual-list__scroller"
    role="region"
    aria-label={label}
    tabindex="0"
    {onscroll}
    onwheel={cancelJump}
    ontouchstart={cancelJump}
    onpointerdown={cancelJump}
    onkeydown={cancelJump}
  >
    {#if hasMore || loadingMore}
      <div class="ca-virtual-list__head" {@attach measureHead}>
        <!-- One node for both states (#1067): the threshold starts a load while a pointer or a test is on its way
             here, and swapping the button for a text detached the click target and dropped focus. `aria-disabled`,
             not `disabled`: a disabled button loses focus. -->
        <button
          type="button"
          class="ca-virtual-list__older"
          class:ca-virtual-list__loading={loadingMore}
          aria-busy={loadingMore ? 'true' : undefined}
          aria-disabled={loadingMore ? 'true' : undefined}
          onclick={() => { if (!loadingMore) loadOlder(); }}
        >
          {loadingMore ? t().virtualList.loadingOlder : t().virtualList.loadOlder}
        </button>
      </div>
    {/if}

    {#if pinned && separator}
      <!-- A zero-height sticky anchor at the top of the content: the copy hangs from it, so it takes no room. -->
      <div class="ca-virtual-list__pin">
        <div class="ca-virtual-list__sticky" aria-hidden="true" style="transform:translateY({pinned.push}px)">
          {@render separator(pinned.prev, pinned.it)}
        </div>
      </div>
    {/if}

    {#if items.length === 0}
      <div class="ca-virtual-list__empty">{@render empty?.()}</div>
    {:else}
      <ul class="ca-virtual-list__list" style="block-size:{total - headH}px">
        {#each rows as row (row.key)}
          <li
            class="ca-virtual-list__item"
            style="transform:translateY({row.top}px)"
            aria-setsize={items.length}
            aria-posinset={row.i + 1}
            data-ca-flash={flashKey === row.key ? '' : undefined}
            {@attach (el) => measure(el, row.key)}
          >
            {#if row.sep && separator}
              <div class="ca-virtual-list__sep" {@attach measureSep}>{@render separator(row.prev, row.it)}</div>
            {/if}
            {@render item(row.it, row.i)}
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-virtual-list {
      min-width: 0;
      /* A flex child gives way to its siblings instead of overflowing the column (#667). */
      min-height: 0;
      /* A percentage height resolves against the parent, not an auto-height root (#830). */
      height: var(--ca-virtual-list-h);
    }

    .ca-virtual-list__scroller {
      position: relative;
      height: 100%;
      overflow-y: auto;
      overscroll-behavior-y: contain;
      /* Anchoring is done by hand (keyed): the browser heuristic fights absolute rows. */
      overflow-anchor: none;
    }
    /* No frame by default: the screen around the list (header, panel, footer) decides (#913). */
    .ca-virtual-list--bordered .ca-virtual-list__scroller {
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      border-radius: var(--ca-radius-lg);
    }
    .ca-virtual-list__scroller:focus-visible {
      outline: var(--ca-border-width-focus) solid var(--ca-focus-ring);
      outline-offset: 2px;
    }

    /*
     * In flow at the top of the content, so it is only in view when the start of the history is and never
     * covers a row (#1032). Its measured height is part of the list offsets. One fixed block-size for the
     * button and the loading note: the swap between them, or the header going away, moves nothing.
     */
    .ca-virtual-list__head {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      justify-content: center;
      block-size: calc(var(--ca-touch-target) + var(--ca-space-2) * 2);
    }

    .ca-virtual-list__older {
      min-block-size: var(--ca-touch-target);
      padding: var(--ca-space-1-5) var(--ca-space-4);
      border: var(--ca-border-width) solid var(--ca-outline-default);
      border-radius: var(--ca-radius-pill);
      background: var(--ca-surface-raised);
      color: var(--ca-text-primary);
      font: inherit;
      font-size: var(--ca-font-size-caption);
      cursor: pointer;
    }
    .ca-virtual-list__older:hover { background: var(--ca-action-hover); }
    .ca-virtual-list__older:focus-visible {
      outline: var(--ca-border-width-focus) solid var(--ca-focus-ring);
      outline-offset: 2px;
    }

    /* The same button while a page loads: muted, no hover fill, the reset's not-allowed cursor (aria-disabled). */
    .ca-virtual-list__older.ca-virtual-list__loading,
    .ca-virtual-list__older.ca-virtual-list__loading:hover {
      background: var(--ca-surface-raised);
      color: var(--ca-text-secondary);
    }

    .ca-virtual-list__list {
      position: relative;
      list-style: none;
      margin: 0;
      padding: 0;
    }

    .ca-virtual-list__item {
      position: absolute;
      inset-block-start: 0;
      inset-inline: 0;
      contain: layout style;
    }
    .ca-virtual-list__item[data-ca-flash] {
      animation: ca-virtual-list-flash calc(1.6s * var(--ca-paint-scale, 1)) ease-out;
    }
    @keyframes ca-virtual-list-flash {
      0%, 35% {
        background: color-mix(in oklab, var(--ca-focus-ring) 16%, transparent);
        box-shadow: inset 0 0 0 2px var(--ca-focus-ring);
      }
      100% {
        background: transparent;
        box-shadow: inset 0 0 0 2px transparent;
      }
    }

    /* Reduced motion keeps the cue, still: the ring stays until the flash is cleared. */
    @media (prefers-reduced-motion: reduce) {
      .ca-virtual-list__item[data-ca-flash] {
        animation: none;
        background: color-mix(in oklab, var(--ca-focus-ring) 16%, transparent);
        box-shadow: inset 0 0 0 2px var(--ca-focus-ring);
      }
    }

    /* Zero-height anchor at the top of the content; the pinned separator hangs from it. */
    .ca-virtual-list__pin {
      position: sticky;
      inset-block-start: 0;
      block-size: 0;
      z-index: 1;
    }
    .ca-virtual-list__sticky {
      position: absolute;
      inset-block-start: 0;
      inset-inline: 0;
      background: var(--ca-surface-base);
    }

    .ca-virtual-list__empty {
      display: grid;
      place-items: center;
      min-block-size: 100%;
      padding: var(--ca-space-6);
      color: var(--ca-text-secondary);
      font-size: var(--ca-font-size-body2);
    }

    @media (forced-colors: active) {
      .ca-virtual-list__older { border: 1px solid CanvasText; }
    }
}
</style>
