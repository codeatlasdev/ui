<script lang="ts">
  import { onDestroy, tick, untrack } from 'svelte';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import { emoji as emojiMessages } from '../../i18n/groups/emoji.js';
  import { announce } from '../../utils/announce.js';
  import { emojiData, pushRecent, readRecents, readTone, searchEmoji, withTone, writeTone } from '../../emoji/emoji.js';
  import type { CustomEmoji, EmojiDataset, EmojiPick, EmojiRow, SkinTone } from '../../emoji/types.js';
  const t = useMessages(emojiMessages);
  const currentLocale = useLocale();

  /**
   * EmojiPicker: search, categories, recently used, skin tones and custom emoji in a grid that renders only the
   * rows in view (1,900+ emoji, a few dozen buttons). The names and search keywords come from a lazy chunk per
   * locale (`en`, `pt-BR` built in), loaded when the picker first mounts; accents and case are ignored, so
   * "coracao" finds the red heart.
   *
   * Keyboard: the search field first; ArrowDown enters the grid, then the arrows move in two dimensions (Home/End
   * within a row, Ctrl+Home/End to the ends, PageUp/PageDown by a screenful), Enter or Space picks. The grid is one
   * tab stop (roving tabindex); every emoji button is named by its localized name. Put it in a `Popover` (or use
   * `EmojiButton`): Escape closes that and returns focus to the trigger.
   *
   * Usage:
   *   <EmojiPicker onpick={(e) => react(e.emoji)} locale="pt-BR" />
   */
  interface Props {
    /** An emoji was chosen. `emoji` is the character (with the chosen skin tone), or `:id:` for a custom one. */
    onpick: (pick: EmojiPick) => void;
    /** How many recently used emoji to keep and show (stored in the browser). 0 turns the section off. */
    recents?: number;
    /** `auto` (default): the reader's last choice, picked in the footer and remembered. A number 1 to 5 (light to dark) or `none` fixes it and hides the footer choice. */
    skinTone?: SkinTone;
    /** The team's own emoji, shown first in a "Custom" section. */
    customEmoji?: readonly CustomEmoji[];
    /** Language of names and search keywords. Default: the active UI locale. Unknown ones fall back to English. */
    locale?: string;
    /** Accessible name of the picker. Default: a localized "Emoji picker". */
    label?: string;
    /** Move focus to the search field when the picker mounts (a popover does). */
    autofocus?: boolean;
    class?: string;
  }
  let {
    onpick,
    recents = 8,
    skinTone = 'auto',
    customEmoji = [],
    locale,
    label,
    autofocus = false,
    class: className = '',
  }: Props = $props();

  const COLS = 8;
  /** Overscan, in rows, above and below the view. */
  const AHEAD = 3;
  /** One representative glyph per standard group, for the category buttons. */
  const GLYPHS = ['😀', '👋', '🐻', '🍔', '✈️', '⚽', '💡', '❤️', '🏁'];

  type Cell = { key: string; char: string; name: string; custom?: CustomEmoji };
  type Section = { id: string; title: string; glyph: string; cells: Cell[] };
  type Row =
    | { kind: 'head'; top: number; height: number; title: string; section: number }
    | { kind: 'cells'; top: number; height: number; cells: Cell[]; start: number; section: number };

  let data = $state<EmojiDataset | null>(null);
  let query = $state('');
  /** The query the grid shows: it follows `query` after a short pause, so typing does not rebuild 1,900 cells per key. */
  let q = $state('');
  let tone = $state<Exclude<SkinTone, 'auto'>>(untrack(() => (skinTone === 'auto' ? readTone() : skinTone)));
  let recentList = $state<string[]>(untrack(() => (recents > 0 ? readRecents().slice(0, recents) : [])));
  let active = $state(0);
  let hint = $state('');
  let scrollTop = $state(0);
  let viewH = $state(280);
  /** Cell and header heights in px, read from the CSS tokens (they grow on touch). */
  let cellH = $state(36);
  let headH = $state(28);

  let grid = $state<HTMLElement | null>(null);
  let search = $state<HTMLInputElement | null>(null);
  let probeCell = $state<HTMLElement | null>(null);
  let probeHead = $state<HTMLElement | null>(null);

  $effect(() => {
    const id = locale ?? currentLocale();
    let live = true;
    void emojiData(id).then((d) => {
      if (live) data = d;
    });
    return () => {
      live = false;
    };
  });

  $effect(() => {
    if (skinTone !== 'auto') tone = skinTone;
  });

  let pause: ReturnType<typeof setTimeout> | undefined;
  function onsearch() {
    clearTimeout(pause);
    pause = setTimeout(() => {
      q = query.trim();
      active = 0;
      if (grid) grid.scrollTop = 0;
    }, 90);
  }
  onDestroy(() => clearTimeout(pause));

  const byChar = $derived.by(() => {
    const m = new Map<string, EmojiRow>();
    if (!data) return m;
    for (const r of data.emoji) {
      m.set(r[0], r);
      if (r[4] !== 0) for (const s of r[4]) m.set(s, r);
    }
    return m;
  });

  const cellOf = (r: EmojiRow): Cell => ({ key: r[0], char: withTone(r, tone), name: r[1] });
  const customCell = (c: CustomEmoji): Cell => ({ key: `:${c.id}:`, char: `:${c.id}:`, name: c.name, custom: c });

  const sections = $derived.by<Section[]>(() => {
    if (!data) return [];
    if (q) {
      const needle = q.toLowerCase();
      const hits = searchEmoji(data, q).map(cellOf);
      const own = customEmoji.filter((c) => c.name.toLowerCase().includes(needle) || c.id.toLowerCase().includes(needle)).map(customCell);
      return [{ id: 'results', title: t().emoji.results, glyph: '🔎', cells: [...own, ...hits] }];
    }
    const out: Section[] = [];
    if (customEmoji.length > 0) out.push({ id: 'custom', title: t().emoji.custom, glyph: '⭐', cells: customEmoji.map(customCell) });
    const seen = recentList
      .map((e) => {
        const c = customEmoji.find((x) => `:${x.id}:` === e);
        if (c) return customCell(c);
        const row = byChar.get(e);
        return row ? { key: row[0], char: e, name: row[1] } : null;
      })
      .filter((c): c is Cell => c !== null);
    if (seen.length > 0) out.push({ id: 'recents', title: t().emoji.recents, glyph: '🕘', cells: seen });
    const per: Cell[][] = data.groups.map(() => []);
    for (const r of data.emoji) per[r[3]]?.push(cellOf(r));
    data.groups.forEach((g, i) => out.push({ id: `g${i}`, title: g, glyph: GLYPHS[i] ?? '🙂', cells: per[i] }));
    return out;
  });

  /** Every cell in reading order: the index space of keyboard navigation. */
  const flat = $derived(sections.flatMap((s) => s.cells));

  const layout = $derived.by(() => {
    const rows: Row[] = [];
    let y = 0;
    let start = 0;
    sections.forEach((s, si) => {
      if (s.cells.length === 0) return;
      rows.push({ kind: 'head', top: y, height: headH, title: s.title, section: si });
      y += headH;
      for (let i = 0; i < s.cells.length; i += COLS) {
        const cells = s.cells.slice(i, i + COLS);
        rows.push({ kind: 'cells', top: y, height: cellH, cells, start, section: si });
        y += cellH;
        start += cells.length;
      }
    });
    return { rows, total: y };
  });

  /** Index of the row containing `y`. */
  function rowAt(y: number) {
    const rows = layout.rows;
    let lo = 0;
    let hi = rows.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (rows[mid].top <= y) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }
  const rowOfCell = (i: number) => layout.rows.findIndex((r) => r.kind === 'cells' && i >= r.start && i < r.start + r.cells.length);

  /** The rows in the DOM: the view plus a margin, and always the row of the active cell (the one tab stop). */
  const visible = $derived.by(() => {
    if (layout.rows.length === 0) return [];
    const a = Math.max(0, rowAt(scrollTop) - AHEAD);
    const b = Math.min(layout.rows.length - 1, rowAt(scrollTop + viewH) + AHEAD);
    const keep = rowOfCell(active);
    const out = [];
    for (let i = a; i <= b; i++) out.push({ i, row: layout.rows[i] });
    if (keep >= 0 && (keep < a || keep > b)) out.push({ i: keep, row: layout.rows[keep] });
    return out;
  });

  /** The section whose header is pinned at the top, and how far the next header pushes it up. */
  const pinned = $derived.by(() => {
    const rows = layout.rows;
    if (rows.length === 0) return null;
    const cur = rows[rowAt(scrollTop)].section;
    const head = rows.find((r) => r.kind === 'head' && r.section === cur);
    if (!head || head.kind !== 'head') return null;
    const next = rows.find((r) => r.kind === 'head' && r.section > cur);
    const push = next ? Math.min(0, next.top - scrollTop - headH) : 0;
    return { title: head.title, push };
  });

  // Measure the CSS tokens and the viewport.
  $effect(() => {
    const g = grid;
    if (!g || !probeCell || !probeHead) return;
    const read = () => {
      viewH = g.clientHeight;
      cellH = probeCell?.getBoundingClientRect().height || cellH;
      headH = probeHead?.getBoundingClientRect().height || headH;
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(g);
    ro.observe(probeCell);
    ro.observe(probeHead);
    return () => ro.disconnect();
  });

  $effect(() => {
    if (autofocus && search) search.focus({ preventScroll: true });
  });

  // Tell a screen reader how many matches a search found, once it settles.
  $effect(() => {
    if (!q || !data) return;
    const n = flat.length;
    untrack(() => announce(n === 0 ? t().emoji.empty(q) : t().emoji.found(n)));
  });

  function onscroll() {
    if (grid) scrollTop = grid.scrollTop;
  }

  function pick(c: Cell) {
    if (recents > 0) recentList = pushRecent(c.char, recents);
    onpick({ emoji: c.char, name: c.name, custom: c.custom });
  }

  function setTone(next: Exclude<SkinTone, 'auto'>) {
    tone = next;
    writeTone(next);
  }

  /** Brings the cell's row into view and moves focus to it once it is rendered. */
  async function go(i: number) {
    if (flat.length === 0) return;
    const to = Math.max(0, Math.min(flat.length - 1, i));
    active = to;
    const ri = rowOfCell(to);
    const row = layout.rows[ri];
    if (grid && row) {
      // Leave room for the pinned header above the row.
      const topEdge = row.top - headH;
      if (topEdge < grid.scrollTop) grid.scrollTop = Math.max(0, topEdge);
      else if (row.top + row.height > grid.scrollTop + grid.clientHeight) grid.scrollTop = row.top + row.height - grid.clientHeight;
      scrollTop = grid.scrollTop;
    }
    await tick();
    grid?.querySelector<HTMLElement>(`[data-i="${to}"]`)?.focus({ preventScroll: true });
  }

  /** The cell directly above/below `i` (same column, or the row's last cell), skipping header rows. */
  function vertical(i: number, dir: 1 | -1) {
    const ri = rowOfCell(i);
    const row = layout.rows[ri];
    if (!row || row.kind !== 'cells') return i;
    const col = i - row.start;
    let r = ri + dir;
    while (layout.rows[r] && layout.rows[r].kind !== 'cells') r += dir;
    const next = layout.rows[r];
    if (!next || next.kind !== 'cells') return dir === -1 ? -1 : i;
    return next.start + Math.min(col, next.cells.length - 1);
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.altKey || e.metaKey) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (!el) return;
    const i = Number(el.dataset.i);
    const row = layout.rows[rowOfCell(i)];
    const page = Math.max(1, Math.floor(viewH / cellH) - 1);
    let next: number | null = null;
    if (e.key === 'ArrowRight') next = i + 1;
    else if (e.key === 'ArrowLeft') next = i - 1;
    else if (e.key === 'ArrowDown') next = vertical(i, 1);
    else if (e.key === 'ArrowUp') {
      next = vertical(i, -1);
      if (next < 0) {
        e.preventDefault();
        search?.focus();
        return;
      }
    } else if (e.key === 'Home') next = e.ctrlKey ? 0 : row?.kind === 'cells' ? row.start : i;
    else if (e.key === 'End') next = e.ctrlKey ? flat.length - 1 : row?.kind === 'cells' ? row.start + row.cells.length - 1 : i;
    else if (e.key === 'PageDown') {
      next = i;
      for (let k = 0; k < page; k++) next = vertical(next, 1);
    } else if (e.key === 'PageUp') {
      next = i;
      for (let k = 0; k < page; k++) {
        const up = vertical(next, -1);
        if (up < 0) break;
        next = up;
      }
    }
    if (next === null) return;
    e.preventDefault();
    void go(next);
  }

  function onsearchkey(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' && flat.length > 0) {
      e.preventDefault();
      // The pause may not have run yet: show what was typed before moving into it.
      if (q !== query.trim()) {
        clearTimeout(pause);
        q = query.trim();
        active = 0;
      }
      void go(Math.min(active, Math.max(0, flat.length - 1)));
    } else if (e.key === 'Enter' && q && flat.length > 0) {
      // Enter on a search picks the best match, the way a command palette does.
      e.preventDefault();
      pick(flat[0]);
    }
  }

  /** Scrolls a category's header to the top. */
  function jump(si: number) {
    const head = layout.rows.find((r) => r.kind === 'head' && r.section === si);
    if (head && grid) {
      grid.scrollTop = head.top;
      scrollTop = head.top;
    }
  }

  const toneSample = $derived(data?.emoji.find((r) => r[4] !== 0) ?? null);
  const rowCount = $derived(layout.rows.length);
</script>

<div class="ca-emoji {className}" role="group" aria-label={label ?? t().emoji.label} aria-busy={data ? undefined : 'true'}>
  <div class="ca-emoji__search">
    <input
      bind:this={search}
      bind:value={query}
      type="search"
      class="ca-emoji__input"
      aria-label={t().emoji.search}
      placeholder={t().emoji.searchPlaceholder}
      autocomplete="off"
      spellcheck="false"
      oninput={onsearch}
      onkeydown={onsearchkey}
    />
  </div>

  {#if data && !q}
    <div class="ca-emoji__cats" role="group" aria-label={t().emoji.categories}>
      {#each sections as s, si (s.id)}
        {#if s.cells.length > 0}
          <button type="button" class="ca-emoji__cat" aria-label={s.title} title={s.title} onclick={() => jump(si)}>
            <span aria-hidden="true">{s.glyph}</span>
          </button>
        {/if}
      {/each}
    </div>
  {/if}

  <div
    bind:this={grid}
    class="ca-emoji__grid"
    role="grid"
    aria-label={t().emoji.grid}
    aria-rowcount={rowCount}
    aria-colcount={COLS}
    tabindex="-1"
    {onscroll}
    {onkeydown}
  >
    {#if !data}
      <p class="ca-emoji__note">{t().emoji.loading}</p>
    {:else if flat.length === 0}
      <p class="ca-emoji__note">{t().emoji.empty(q)}</p>
    {:else}
      {#if pinned}
        <div class="ca-emoji__pin" aria-hidden="true">
          <div class="ca-emoji__head ca-emoji__head--pinned" style="transform:translateY({pinned.push}px)">{pinned.title}</div>
        </div>
      {/if}
      <div class="ca-emoji__space" style="block-size:{layout.total}px">
        {#each visible as { i, row } (i)}
          {#if row.kind === 'head'}
            <div class="ca-emoji__row ca-emoji__row--head" role="row" aria-rowindex={i + 1} style="transform:translateY({row.top}px);block-size:{row.height}px">
              <div class="ca-emoji__head" role="columnheader" aria-colspan={COLS}>{row.title}</div>
            </div>
          {:else}
            <div class="ca-emoji__row" role="row" aria-rowindex={i + 1} style="transform:translateY({row.top}px);block-size:{row.height}px">
              {#each row.cells as c, k (c.key)}
                {@const idx = row.start + k}
                <div role="gridcell" class="ca-emoji__cell">
                  <button
                    type="button"
                    class="ca-emoji__btn"
                    data-i={idx}
                    tabindex={idx === active ? 0 : -1}
                    aria-label={c.name}
                    onclick={() => pick(c)}
                    onfocus={() => {
                      active = idx;
                      hint = c.name;
                    }}
                    onmouseenter={() => (hint = c.name)}
                  >
                    {#if c.custom}
                      <img class="ca-emoji__img" src={c.custom.url} alt="" draggable="false" />
                    {:else}
                      <span class="ca-emoji__glyph" aria-hidden="true">{c.char}</span>
                    {/if}
                  </button>
                </div>
              {/each}
            </div>
          {/if}
        {/each}
      </div>
    {/if}
  </div>

  <div class="ca-emoji__foot">
    <span class="ca-emoji__hint" aria-hidden="true">{hint}</span>
    {#if skinTone === 'auto' && toneSample}
      <div class="ca-emoji__tones" role="radiogroup" aria-label={t().emoji.tone}>
        {#each [0, 1, 2, 3, 4, 5] as n (n)}
          {@const v = n === 0 ? 'none' : (n as 1 | 2 | 3 | 4 | 5)}
          <button
            type="button"
            class="ca-emoji__tone"
            role="radio"
            aria-checked={tone === v ? 'true' : 'false'}
            aria-label={t().emoji.tones[n]}
            title={t().emoji.tones[n]}
            onclick={() => setTone(v)}
          >
            <span aria-hidden="true">{withTone(toneSample, v)}</span>
          </button>
        {/each}
      </div>
    {/if}
  </div>

  <!-- Probes: the height of a cell and of a header, whatever the density and pointer size make of them. -->
  <span bind:this={probeCell} class="ca-emoji__probe ca-emoji__probe--cell" aria-hidden="true"></span>
  <span bind:this={probeHead} class="ca-emoji__probe ca-emoji__probe--head" aria-hidden="true"></span>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-emoji {
      --ca-emoji-cell: 2.25rem;
      --ca-emoji-head: 1.75rem;
      position: relative;
      display: flex;
      flex-direction: column;
      inline-size: calc(var(--ca-emoji-cell) * 8 + var(--ca-space-4) + 0.75rem);
      max-inline-size: 100%;
      color: var(--ca-text-primary);
      font-size: var(--ca-font-size-body2);
    }
    @media (pointer: coarse) {
      .ca-emoji { --ca-emoji-cell: var(--ca-touch-target); --ca-emoji-head: 2rem; }
    }

    .ca-emoji__search { padding: var(--ca-space-2) var(--ca-space-2) var(--ca-space-1); }
    .ca-emoji__input {
      box-sizing: border-box;
      inline-size: 100%;
      min-block-size: 2.25rem;
      padding: 0 var(--ca-space-3);
      border: var(--ca-border-width) solid var(--ca-outline-default);
      border-radius: var(--ca-radius-md);
      background: var(--ca-surface-base);
      color: var(--ca-text-primary);
      font: inherit;
    }
    .ca-emoji__input::placeholder { color: var(--ca-text-secondary); }
    .ca-emoji__input:focus-visible {
      outline: var(--ca-border-width-focus) solid var(--ca-focus-ring);
      outline-offset: 1px;
    }

    .ca-emoji__cats {
      display: flex;
      justify-content: space-between;
      padding: 0 var(--ca-space-2);
    }
    .ca-emoji__cat {
      appearance: none;
      display: grid;
      place-items: center;
      inline-size: var(--ca-emoji-cell);
      block-size: 2rem;
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: var(--ca-radius-md);
      background: none;
      font: inherit;
      cursor: pointer;
    }
    .ca-emoji__cat:hover { background: var(--ca-action-hover); }
    .ca-emoji__cat:focus-visible {
      outline: var(--ca-border-width-focus) solid var(--ca-focus-ring);
      outline-offset: -2px;
    }

    .ca-emoji__grid {
      position: relative;
      block-size: calc(var(--ca-emoji-cell) * 7);
      overflow-y: auto;
      overscroll-behavior: contain;
      padding-inline: var(--ca-space-2);
      /* Rows are placed by hand; the browser's anchoring would fight them. */
      overflow-anchor: none;
    }
    .ca-emoji__space { position: relative; }
    .ca-emoji__row {
      position: absolute;
      inset-block-start: 0;
      inset-inline: 0;
      display: flex;
    }
    .ca-emoji__cell { flex: none; inline-size: var(--ca-emoji-cell); }
    .ca-emoji__btn {
      appearance: none;
      display: grid;
      place-items: center;
      inline-size: 100%;
      block-size: var(--ca-emoji-cell);
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: var(--ca-radius-md);
      background: none;
      font: inherit;
      cursor: pointer;
    }
    .ca-emoji__btn:hover { background: var(--ca-action-hover); }
    .ca-emoji__btn:focus-visible {
      outline: var(--ca-border-width-focus) solid var(--ca-focus-ring);
      outline-offset: -2px;
    }
    .ca-emoji__glyph { font-size: 1.4rem; line-height: 1; }
    .ca-emoji__img { inline-size: 1.5rem; block-size: 1.5rem; object-fit: contain; }

    .ca-emoji__head {
      display: flex;
      align-items: center;
      block-size: var(--ca-emoji-head);
      padding-inline: var(--ca-space-1);
      color: var(--ca-text-secondary);
      font-size: var(--ca-font-size-caption);
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    /* A zero-height sticky anchor; the pinned header hangs from it and takes no room. */
    .ca-emoji__pin {
      position: sticky;
      inset-block-start: 0;
      block-size: 0;
      z-index: 1;
    }
    .ca-emoji__head--pinned {
      position: absolute;
      inset-block-start: 0;
      inset-inline: calc(var(--ca-space-2) * -1);
      padding-inline: calc(var(--ca-space-2) + var(--ca-space-1));
      background: var(--ca-surface-raised);
    }
    .ca-emoji__row--head { z-index: 0; }

    .ca-emoji__note {
      margin: 0;
      padding: var(--ca-space-6) var(--ca-space-3);
      color: var(--ca-text-secondary);
      text-align: center;
    }

    .ca-emoji__foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--ca-space-2);
      min-block-size: 2.5rem;
      padding: var(--ca-space-1) var(--ca-space-2);
      border-block-start: var(--ca-border-width) solid var(--ca-outline-subtle);
    }
    .ca-emoji__hint {
      min-inline-size: 0;
      color: var(--ca-text-secondary);
      font-size: var(--ca-font-size-caption);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .ca-emoji__tones { display: flex; gap: var(--ca-space-0-5); flex: none; }
    .ca-emoji__tone {
      appearance: none;
      display: grid;
      place-items: center;
      inline-size: 1.75rem;
      block-size: 1.75rem;
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: var(--ca-radius-pill);
      background: none;
      font: inherit;
      cursor: pointer;
    }
    .ca-emoji__tone[aria-checked='true'] { box-shadow: inset 0 0 0 2px var(--ca-brand-main); }
    .ca-emoji__tone:hover { background: var(--ca-action-hover); }
    .ca-emoji__tone:focus-visible {
      outline: var(--ca-border-width-focus) solid var(--ca-focus-ring);
      outline-offset: 1px;
    }
    @media (pointer: coarse) {
      .ca-emoji__tone { inline-size: var(--ca-touch-target); block-size: var(--ca-touch-target); }
      .ca-emoji__foot { flex-wrap: wrap; }
    }

    .ca-emoji__probe {
      position: absolute;
      visibility: hidden;
      pointer-events: none;
      inline-size: 0;
    }
    .ca-emoji__probe--cell { block-size: var(--ca-emoji-cell); }
    .ca-emoji__probe--head { block-size: var(--ca-emoji-head); }

    @media (forced-colors: active) {
      .ca-emoji__input { border: 1px solid CanvasText; }
      .ca-emoji__tone[aria-checked='true'] { outline: 2px solid Highlight; }
    }
}
</style>
