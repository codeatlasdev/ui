<script lang="ts" generics="C extends { id: string; label: string; color?: string }">
  /**
   * `Kanban overview`: a chip per column above the desktop board (colour, name, count). A chip scrolls the board
   * to its column; the current one follows the scroll. One Tab stop, walked with the arrows. Styled by `kanban.css`.
   */
  import { safeColor } from '../../utils/safe-color.js';
  import { rovingFocus } from '../../primitives/index.js';
  import { revealInStrip } from '../../utils/reveal-in-strip.js';

  let { board, columns, count, label }: {
    board?: HTMLElement;
    columns: C[];
    count: (column: C) => string;
    label: string;
  } = $props();

  const COLUMN = '[data-kanban-column], [data-kanban-hidden]';
  const idOf = (el: HTMLElement) => el.dataset.kanbanColumn ?? el.dataset.kanbanHidden;
  let strip = $state<HTMLElement>();
  /** The column the scroll leads with, and the chip the person pressed (it wins until they move the board). */
  let leading = $state<string>();
  let picked = $state<string>();
  const current = $derived(picked ?? leading ?? columns[0]?.id);

  $effect(() => {
    const node = board;
    if (!node?.parentElement) return;
    const follow = () => {
      const all = [...node.querySelectorAll<HTMLElement>(COLUMN)];
      const start = node.getBoundingClientRect().left;
      const atEnd = node.scrollLeft > 0 && node.scrollLeft >= node.scrollWidth - node.clientWidth - 1;
      const first = all.find((el) => {
        const r = el.getBoundingClientRect();
        return r.left + r.width / 2 > start;
      });
      const hit = atEnd ? all.at(-1) : first;
      leading = hit && idOf(hit);
    };
    // Whatever moves the board by hand (wheel, drag, scrollbar, keys, the stage arrows) lets the pick go.
    const release = (e: Event) => {
      if (!strip?.contains(e.target as Node)) picked = undefined;
    };
    const root = node.parentElement;
    const hands = ['wheel', 'pointerdown', 'keydown'];
    for (const type of hands) root.addEventListener(type, release, { capture: true, passive: true });
    node.addEventListener('scroll', follow, { passive: true });
    return () => {
      for (const type of hands) root.removeEventListener(type, release, true);
      node.removeEventListener('scroll', follow);
    };
  });

  $effect(() => {
    void current;
    const chip = strip?.querySelector<HTMLElement>('[aria-current]');
    if (strip && chip) revealInStrip(strip, chip);
  });

  function go(id: string) {
    picked = id;
    const sel = CSS.escape(id);
    board
      ?.querySelector(`[data-kanban-column="${sel}"], [data-kanban-hidden="${sel}"]`)
      ?.scrollIntoView({ inline: 'start', block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
</script>

<nav
  bind:this={strip}
  class="ca-kanban__tabs ca-kanban__overview ca-x-scroll-cue"
  aria-label={label}
  {@attach (node) => rovingFocus(node, { selector: 'button', orientation: 'horizontal' })}
>
  {#each columns as c (c.id)}
    <button
      type="button"
      class="ca-kanban__tab ca-x-bare-button"
      aria-current={current === c.id ? 'true' : undefined}
      data-active={current === c.id ? '' : undefined}
      onclick={() => go(c.id)}
    >
      <span class="ca-kanban__dot" style:--ca-kanban-color={safeColor(c.color, 'Kanban')} aria-hidden="true"></span>
      <span class="ca-kanban__tab-label">{c.label}</span>
      <span class="ca-kanban__count">{count(c)}</span>
    </button>
  {/each}
</nav>
