<script lang="ts" module>
  import type { VirtualListAlign } from './geometry.js';
  export type { VirtualListAlign };
  export interface VirtualListHandle {
    /**
     * Scrolls to the row with this key, even when it is far outside the rendered window or above rows
     * that were just prepended, and resolves `true` once it sits there (its measured height included).
     * Resolves `false` for a key that is not in the list and when the reader takes over (wheel, touch,
     * key, scrollbar) before it lands. `highlight` sets `data-ca-flash` on the row for a moment.
     * `smooth` eases over `--ca-duration-slow`; it is ignored under `prefers-reduced-motion`.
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
  import './virtual-list.css';
  import type { HTMLAttributes } from 'svelte/elements';
  import type { Snippet } from 'svelte';
  import { onDestroy, tick, untrack } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { virtualList } from '../../i18n/groups/virtualList.js';
  import { pageLoad } from '../../i18n/groups/pageLoad.js';
  import { pageGate } from '../../utils/page-gate.svelte.js';
  import { announce } from '../../utils/announce.js';
  import { observedBlockSize } from '../../utils/observed-size.js';
  import { alignTop, indexAt, layoutOffsets, pinnedGroup } from './geometry.js';
  import { useMeasureAhead } from './measure-ahead.svelte.js';
  import { useTailSpace } from './tail-space.svelte.js';
  import { easeScroll, frames } from './scroll-ease.js';
  import { ms } from '../../motion/time.js';
  import { reducedMotion } from '../../stores/reduced-motion.svelte.js';
  const t = useMessages(virtualList);
  const ts = useMessages(pageLoad);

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
   * - A page that brings nothing new is not asked for again until the reader comes back to the top or presses the
   *   button; `loadError` (or a rejected promise from `onloadmore`) stops it until "Retry".
   *
   * `variant="plain"`: the same engine for any long list (a log, a diff, a file tree, search results): rows are
   * `<div>`s, no list semantics and no announcements (the app gives its own roles), `label` optional, `follow` off by
   * default. `bind:scroller` drives the scroll position; `header` and `footer` scroll with the rows.
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
    /** Rows, oldest first. Prepend older history to it; append new messages to it. */
    items: readonly T[];
    /** One row. Rendered inside an `<li>` (a `<div>` with `variant="plain"`). */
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
     * While idle (no scroll for 150 ms, and after mount), measure every row this far above and below, a slice per
     * frame, then let them unmount: their heights stay known, so the next gesture never re-measures into lost
     * distance (#1046). A number is viewport heights; `{ rows: n }` or `{ px: n }` is the same at any scroller
     * height (#1833). Any scroll pauses it. Default 0 (off): rows mounted ahead load their images, so the app opts in.
     */
    measureAhead?: number | { rows: number } | { px: number };
    /** Height of the scrolling area (any CSS length). */
    height?: string;
    /** Draw a border and radius around the scroller. Off by default: the surrounding screen frames the list. */
    bordered?: boolean;
    /** Accessible name of the scrolling region (required unless `variant="plain"`, where it makes the scroller a named region). */
    label?: string;
    /** `list` (default): a chat history (`ul`/`li`, arrivals announced). `plain`: `div` rows, no semantics of its own. */
    variant?: 'list' | 'plain';
    /** Bindable, read-only: the scrolling element (find in page, scroll to a line, the app's keyboard handling). */
    scroller?: HTMLElement | null;
    /** Content above the first row, inside the scroll (a file header, a column title). */
    header?: Snippet;
    /** Content after the last row, inside the scroll (an end marker). */
    footer?: Snippet;
    /** Stay pinned to the newest row while the user is at the bottom; scrolling up lets go. @default true (`false` with `variant="plain"`) */
    follow?: boolean;
    /**
     * Key of the row to put at the top of the view, usually the question just sent: room is reserved under
     * it until the rows below fill the view, so the answer grows without moving the reader. While set, the
     * list does not follow the tail.
     */
    anchorKey?: string | number;
    /** Older rows exist. Shows the "Load older" button and enables scroll-triggered loading. */
    hasMore?: boolean;
    /** Older rows are being fetched. Suppresses further `onloadmore` calls. */
    loadingMore?: boolean;
    /** Distance from the top, in px, that triggers `onloadmore`. */
    loadThreshold?: number;
    /** Fetch older rows. A returned promise that rejects counts as `loadError`. */
    onloadmore?: () => void | Promise<unknown>;
    /** The last page failed: while set the list does not call `onloadmore` by itself and offers "Retry". */
    loadError?: unknown;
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
    variant = 'list',
    scroller = $bindable(null),
    header,
    footer,
    follow = variant !== 'plain',
    anchorKey,
    hasMore = false,
    loadingMore = false,
    loadThreshold = 120,
    onloadmore,
    loadError,
    empty,
    separated,
    separator,
    stickySeparators = false,
    onatbottomchange,
    onrangechange,
    class: className = '',
    style,
    ...rest
  }: Props = $props();

  /** Distance from the bottom, in px, that still counts as "at the bottom". */
  const STICK = 24;

  const plain = $derived(variant === 'plain');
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
    return layoutOffsets(keys.length, (i) => sizes.get(keys[i]) ?? estimate(i), headH);
  });
  const total = $derived(offsets[offsets.length - 1] ?? 0);

  const range = $derived.by(() => {
    const n = keys.length;
    if (n === 0) return { start: 0, end: 0 };
    // Before the first measure the viewport is unknown: render a screenful of estimates.
    const vh = viewport || 600;
    const first = indexAt(scrollTop, offsets);
    const last = indexAt(scrollTop + vh, offsets);
    return {
      start: Math.max(0, first - overscan - warm.ahead),
      end: Math.min(n, last + 1 + overscan + warm.ahead),
    };
  });

  const rows = $derived(
    Array.from({ length: range.end - range.start }, (_, j) => {
      const i = range.start + j;
      const prev = i > 0 ? items[i - 1] : undefined;
      return { i, key: keys[i], it: items[i], prev, sep: sepOf(prev, items[i]), top: offsets[i] - headH };
    })
  );

  // ── Sticky separators ─────────────────────────────────────────────────────
  /** Index of the first row of every group (where `separated` says so). Only while pinning. */
  const heads = $derived.by(() => {
    const out: number[] = [];
    if (stickySeparators) for (let i = 0; i < items.length; i++) if (sepOf(items[i - 1], items[i])) out.push(i);
    return out;
  });
  /** Height of the last separator seen, to push the pinned one away and to leave room for it when jumping. */
  let sepH = 0;
  const measureSep = (el: HTMLElement) => void (sepH = el.getBoundingClientRect().height);
  /** A separator is drawn before `it`. */
  const sepOf = (prev: T | undefined, it: T) => !!separated && !!separator && separated(prev, it);
  /** The group head whose separator is pinned, and how far the next one has pushed it up. Null while its own is in view. */
  const pinned = $derived.by(() => {
    const p = pinnedGroup(heads, offsets, scrollTop, sepH);
    return p && { prev: p.head > 0 ? items[p.head - 1] : undefined, it: items[p.head], push: p.push };
  });

  // ── Measure ahead while idle (#1046) ──────────────────────────────────────
  const warm = useMeasureAhead({
    spec: () => measureAhead,
    scroller: () => scroller,
    count: () => keys.length,
    offsets: () => offsets,
    viewport: () => viewport,
    overscan: () => overscan,
    measured: (i) => sizes.has(keys[i]),
  });

  // ── Anchored turn ─────────────────────────────────────────────────────────
  const tail = useTailSpace({
    key: () => anchorKey,
    keys: () => keys,
    offsets: () => offsets,
    viewport: () => viewport,
    scroller: () => scroller,
    jump: (key) => void scrollToKey(key),
    release: () => (atBottom = nearBottom()),
  });
  /** An anchored turn holds still: the tail is not followed. */
  const following = $derived(follow && anchorKey === undefined);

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
        const h = Math.round(observedBlockSize(e) * 100) / 100;
        if (h > 0 && sizes.get(key) !== h) {
          sizes.set(key, h);
          changed = true;
        }
      }
      if (changed) flush();
    }));
  }

  /**
   * The header's height shifts every row offset (it is content, not an overlay). When it appears, resizes or
   * leaves (the last page arrived), the row under the reader stays where it was (#1833).
   */
  function setHead(h: number) {
    if (h === headH) return;
    // At the very top the header is part of what is in view: nothing to hold still, it stays shown (#1804).
    const reading = !!scroller && scroller.scrollTop > 0;
    if (reading) anchorBefore(true);
    headH = h;
    if (reading) void restoreAnchor();
  }
  function measureHead(el: HTMLElement) {
    // As laid out (the observer reports before the first paint): a list in a popover that scales in keeps its real offsets.
    const ho = new ResizeObserver(([e]) => setHead(observedBlockSize(e)));
    ho.observe(el);
    return () => {
      ho.disconnect();
      setHead(0);
    };
  }

  /**
   * A mounted row is measured by the observer alone: its first report comes after this frame's layout, at the same
   * rounding as every later one, and flushes once when the height is new (#1046). Reading the box here forced a
   * layout per row and stored an unrounded height that never matched, so every remount re-laid out the list (#1833).
   */
  function measure(el: HTMLElement, key: string | number) {
    observed.set(el, key);
    observer().observe(el);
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
      if (i >= 0 && !userMoved && !(following && atBottom)) {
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

  /** Where WE last put the scroll position, and the box's height then; `pin()` compares against it to spot a scroll since. */
  let pinnedAt = -1, pinnedIn = 0;
  const atEnd = (el: HTMLElement) => ((pinnedAt = el.scrollTop), (pinnedIn = el.clientHeight));
  /** The box changed height since the pin (a keyboard): the browser clamped the offset, not the reader; a pin follows (#2870). */
  const clamped = (el: HTMLElement) => pinnedIn !== el.clientHeight && el.scrollTop <= pinnedAt && el.scrollTop > pinnedAt - innerHeight;
  /** Set by `pin()` around its own write; consumed by the scroll event that write fires. */
  let selfScroll = false;

  function onscroll() {
    if (!scroller) return;
    scrollTop = scroller.scrollTop;
    // `pin()`'s own write echoes one event: ignored where the pin put it, rows grown since or not (#1833). Others are the user's (#1033).
    const echo = selfScroll && (nearBottom() || Math.abs(scroller.scrollTop - pinnedAt) <= 1);
    selfScroll = false;
    const held = atBottom && clamped(scroller);
    if (!echo && !held) atBottom = nearBottom();
    // At the end by the user's own scroll: that is the pinned position now, for a later resize to re-pin (#1833).
    if (atBottom && !held) atEnd(scroller);
    maybeLoad();
    warm.schedule();
    scheduleReport();
  }

  const older = pageGate('VirtualList', () => ({
    edge: items.length ? getKey(items[0], 0) : undefined, hasMore, loadingMore, loadError, onloadmore,
  }));
  const busy = $derived(loadingMore || older.pending);
  $effect(() => {
    if (older.failed) announce(ts().pageLoad.failed);
  });

  function maybeLoad() {
    if (!scroller) return;
    if (scroller.scrollTop <= loadThreshold) older.auto();
    else older.rearm();
  }

  /** Pin to the tail, unless the user has scrolled away since the pin was queued. */
  function pin() {
    if (!scroller || !atBottom || !following) return;
    // The user may have scrolled since `atBottom` was last computed: trust the DOM.
    if (pinnedAt >= 0 && !clamped(scroller) && Math.abs(scroller.scrollTop - pinnedAt) > 1 && !nearBottom()) {
      atBottom = false;
      return;
    }
    scroller.scrollTop = scroller.scrollHeight;
    // Its event is told from the user's by where it lands (`onscroll`): a flag no event consumed is spent by the next one.
    selfScroll = true;
    atEnd(scroller);
    scrollTop = pinnedAt;
  }

  // ── Reports: at-bottom and in-view range, once per frame ────────────────────
  let reportQueued = false;
  let lastBottom = true;
  let lastFirst = -1, lastLast = -1;
  /** Following the tail counts as at the bottom while a new row waits for its pin. */
  const bottomNow = () => (following && atBottom) || nearBottom();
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
  /** Writes the scroll position at once and takes `atBottom` from it, so a pin queued before the scroll event cannot undo a jump up. */
  function setTop(y: number) {
    if (!scroller) return;
    const max = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    scroller.scrollTo({ top: Math.min(Math.max(0, y), max), behavior: 'instant' });
    scrollTop = scroller.scrollTop;
    atBottom = nearBottom();
  }
  /** Eases from here to `target()` until the reader takes over (a newer jump token). */
  const ease = (target: () => number, token: number) => easeScroll(scroller?.scrollTop ?? 0, target, setTop, () => token === jumpToken && !!scroller, scroller ? ms(scroller, 'var(--ca-duration-slow)') : 0);
  /** A row inside a group is not under its own separator: leave room for the pinned copy above it. */
  const pinRoom = (i: number) => (stickySeparators && heads.length > 0 && !heads.includes(i) ? sepH : 0);
  function wantTop(i: number, align: VirtualListAlign) {
    const el = scroller as HTMLElement;
    return alignTop(offsets[i], sizes.get(keys[i]) ?? estimate(i), el.clientHeight, el.scrollTop, pinRoom(i), align);
  }
  const settled = () => !flushing && !restoring;

  /** Scrolls to the item of that key; `false` when there is none. */ export async function scrollToKey(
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

  /** Scrolls to the end, `smooth` or at once. */ export async function scrollToBottom({ smooth = false }: { smooth?: boolean } = {}): Promise<void> {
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

  /** Whether the list is at its end. */ export function isAtBottom() {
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
    warm.schedule();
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

      // A different list (the previous first row is gone): forget the old one's scroll and sizes, open at the end.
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
        // With the swap, not on the next frame: the app decides on it whether the new last row is unread (#2232).
        if (!lastBottom) onatbottomchange?.((lastBottom = true));
        return;
      }

      const k = next.indexOf(before[0]);
      const prepended = k > 0 ? k : 0;
      const appended = Math.max(0, next.length - prepended - before.length);

      if (prepended > 0 && scroller) {
        // The measured old first row (now at `k`) losing or gaining its separator changes its height now (#1833).
        const top = scroller.scrollTop, read = indexAt(top, beforeOffsets);
        const h = sizes.get(before[0]);
        const sep = h === undefined ? 0 : (Number(sepOf(items[k - 1], items[k])) - Number(sepOf(undefined, items[k]))) * sepH;
        if (sep) sizes.set(before[0], (h ?? 0) + sep), sizeVersion++;
        const target = top + nextOffsets[k] - beforeOffsets[0] + sep;
        if (target !== top) scroller.scrollTop = scrollTop = target;
        // The flush of the new rows' heights restores the row being read; none pending (heights known): restore here.
        const held = (anchor = { key: before[read], delta: beforeOffsets[read] - top - (read ? 0 : sep), at: target });
        restoring = true;
        requestAnimationFrame(() => requestAnimationFrame(() => anchor === held && !flushing && ((restoring = false), void restoreAnchor())));
      }

      if (appended > 0) {
        queueMicrotask(pin);
        requestAnimationFrame(pin);
        // A plain list's rows are not messages: the app announces what it needs.
        if (plain) return;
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

  // A page finished or rows arrived: ask for the next if the reader is still at the top. Skipped on mount so
  // nothing loads before the user gets near the top.
  let mounted = false;
  $effect(() => {
    void [busy, items.length];
    if (mounted && !busy) requestAnimationFrame(maybeLoad);
    mounted = true;
  });

  // Keep the pinned tail pinned when a measured size changes at the bottom, or the viewport resizes.
  $effect(() => {
    sizeVersion;
    total;
    viewport;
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

  onDestroy(() => {
    clearTimeout(timer);
    warm.stop();
    clearTimeout(flashTimer);
    jumpToken++;
    ro?.disconnect();
  });
</script>

<div {...rest} class={['ca-virtual-list', className, { 'ca-virtual-list--bordered': bordered }]} style="--ca-virtual-list-h:{height};{style ?? ''}">
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
  <div
    bind:this={scroller}
    class="ca-virtual-list__scroller"
    role={plain && !label ? undefined : 'region'}
    aria-label={label}
    tabindex="0"
    {onscroll}
    onwheel={cancelJump}
    ontouchstart={cancelJump}
    onpointerdown={cancelJump}
    onkeydown={cancelJump}
  >
    {#if hasMore || loadingMore || header}
      <div class="ca-virtual-list__head" {@attach measureHead}>
        {@render header?.()}
        {#if hasMore || loadingMore}
        {#if older.failed}<span class="ca-virtual-list__failed">{ts().pageLoad.failed}</span>{/if}
        <!-- One node for every state (#1067): the threshold starts a load while a pointer or a test is on its way
             here, and swapping the button for a text detached the click target and dropped focus. `aria-disabled`,
             not `disabled`: a disabled button loses focus. -->
        <button
          type="button"
          class={['ca-virtual-list__older', { 'ca-virtual-list__loading': busy }]}
          aria-busy={busy ? 'true' : undefined}
          aria-disabled={busy ? 'true' : undefined}
          onclick={older.load}
        >
          {busy ? t().virtualList.loadingOlder : older.failed ? ts().pageLoad.retry : t().virtualList.loadOlder}
        </button>
        {/if}
      </div>
    {/if}

    {#if pinned && separator}
      <!-- A zero-height sticky anchor at the top of the content: the copy hangs from it, so it takes no room. -->
      <div class="ca-virtual-list__pin">
        <div class="ca-virtual-list__sticky" aria-hidden="true" style="--_vl-y:{pinned.push}px">
          {@render separator(pinned.prev, pinned.it)}
        </div>
      </div>
    {/if}

    {#if items.length === 0}
      <div class="ca-virtual-list__empty">{@render empty?.()}</div>
    {:else}
      <svelte:element this={plain ? 'div' : 'ul'} class="ca-virtual-list__list" style="--_vl-h:{total - headH}px">
        {#each rows as row (row.key)}
          <svelte:element this={plain ? 'div' : 'li'}
            class="ca-virtual-list__item"
            style="--_vl-y:{row.top}px"
            aria-setsize={plain ? undefined : items.length}
            aria-posinset={plain ? undefined : row.i + 1}
            data-ca-flash={flashKey === row.key ? '' : undefined}
            {@attach (el: HTMLElement) => measure(el, row.key)}
          >
            {#if row.sep && separator}
              <div class="ca-virtual-list__sep" {@attach measureSep}>{@render separator(row.prev, row.it)}</div>
            {/if}
            {@render item(row.it, row.i)}
          </svelte:element>
        {/each}
      </svelte:element>
    {/if}
    {#if anchorKey === undefined}
      {@render footer?.()}
    {:else}
      {#if footer}<div class="ca-x-vlist-foot" {@attach tail.measureFooter}>{@render footer()}</div>{/if}
      <div class="ca-x-vlist-tail" style="--_vl-tail:{tail.space}px" aria-hidden="true"></div>
    {/if}
  </div>
</div>
