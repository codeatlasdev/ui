<script lang="ts">
  import { Maximize2, Minimize2, Minus, SquareArrowOutUpRight, X } from '@lucide/svelte';
  import { innerWidth, innerHeight } from 'svelte/reactivity/window';
  import type { Snippet } from 'svelte';
  import type { HTMLDialogAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { floatingWindow } from '../../i18n/groups/floatingWindow.js';
  import { isTypingTarget } from '../../primitives/typing.js';
  import { chain } from '../../utils/chain.js';
  import { clampRect, defaultRect, type DockZone, type FloatingRect, resizeRect, zoneAt, zoneRect } from './rect.js';
  import { follow } from './pointer.js';
  import { expand } from './expanded.js';
  import './floating-window.css';
  const t = useMessages(floatingWindow);

  /**
   * FloatingWindow: a non-modal window over the page. Drag it by its header (near an edge or a corner a preview
   * shows where it docks), resize it from its edges and corners, or move it with Alt+arrows and resize it with
   * Alt+Shift+arrows (16px). `mode` also has `expanded` (a modal view: top layer, focus trapped, Escape returns)
   * and `minimized` (the header alone; the content stays mounted). It is a complementary landmark, so render it
   * outside `<main>`. It always stays inside the viewport.
   *
   *   <FloatingWindow bind:open bind:rect title="Assistant" onrectchange={(r, final) => final && save(r)}>…</FloatingWindow>
   *
   * Other attributes reach the `<dialog>`.
   */
  interface Props extends Omit<HTMLDialogAttributes, 'children' | 'open' | 'title' | 'class' | 'role' | 'aria-label' | 'onclose'> {
    open?: boolean;
    /** Heading of the header and accessible name of the window. */
    title: string;
    /** Position and size in viewport px (bindable). Unset: the bottom-right corner. */
    rect?: FloatingRect;
    mode?: 'window' | 'expanded' | 'minimized';
    /** Smallest size a resize reaches, in px. Default 280 by 200. */
    minWidth?: number;
    minHeight?: number;
    /** Every change of `rect`; `final` once a gesture or a key press settles. */
    onrectchange?: (rect: FloatingRect, final: boolean) => void;
    onclose?: () => void;
    /** Controls in the header, before the window's own. */
    actions?: Snippet;
    children: Snippet;
    class?: string;
  }

  let {
    open = $bindable(true),
    title,
    rect = $bindable(),
    mode = $bindable('window'),
    minWidth = 280,
    minHeight = 200,
    onrectchange,
    onclose,
    actions,
    children,
    class: className = '',
    style,
    onkeydown,
    ...rest
  }: Props = $props();

  const uid = $props.id();
  let dialog = $state<HTMLDialogElement>();
  let dock = $state<DockZone | null>(null);
  // The geometry is the browser's: nothing is rendered on the server or in the hydrating pass.
  let mounted = $state(false);
  $effect(() => void (mounted = true));

  const screen = $derived({ width: innerWidth.current ?? 0, height: innerHeight.current ?? 0 });
  const min = $derived({ width: minWidth, height: minHeight });
  const box = $derived(rect ? clampRect(rect, screen, min) : defaultRect(screen));
  const windowed = $derived(mode === 'window');

  function change(next: FloatingRect, final: boolean) {
    rect = next;
    onrectchange?.(next, final);
  }

  // A viewport that shrank (or a saved rect from a larger one) moves the window back in.
  $effect(() => {
    if (!mounted || !open || !rect || !screen.width) return;
    if (box.x !== rect.x || box.y !== rect.y || box.width !== rect.width || box.height !== rect.height) change(box, true);
  });

  $effect(() => {
    if (!dialog) return;
    if (mode === 'expanded') return expand(dialog, () => (mode = 'window'));
    dialog.open = true;
  });

  function drag(e: PointerEvent) {
    if (mode === 'expanded' || e.button > 0 || (e.target as Element).closest('button, a, input, select, textarea')) return;
    const from = box;
    let next: FloatingRect | null = null;
    follow(
      e,
      (dx, dy, m) => {
        next = clampRect({ ...from, x: from.x + dx, y: from.y + dy }, screen, min);
        dock = windowed ? zoneAt(m.clientX, m.clientY, screen) : null;
        change(next, false);
      },
      (u) => {
        const zone = u.type === 'pointerup' ? dock : null;
        dock = null;
        if (next) change(zone ? zoneRect(zone, screen) : next, true);
      }
    );
  }

  function resize(e: PointerEvent, edge: DockZone) {
    if (e.button > 0) return;
    const from = box;
    let next: FloatingRect | null = null;
    follow(
      e,
      (dx, dy) => change((next = resizeRect(from, edge, dx, dy, screen, min)), false),
      () => next && change(next, true)
    );
  }

  function key(e: KeyboardEvent) {
    if (!e.altKey || e.ctrlKey || e.metaKey || mode === 'expanded' || isTypingTarget(e.target)) return;
    const dx = e.key === 'ArrowLeft' ? -16 : e.key === 'ArrowRight' ? 16 : 0;
    const dy = e.key === 'ArrowUp' ? -16 : e.key === 'ArrowDown' ? 16 : 0;
    if ((!dx && !dy) || (e.shiftKey && !windowed)) return;
    e.preventDefault();
    const next = e.shiftKey
      ? { ...box, width: box.width + dx, height: box.height + dy }
      : { ...box, x: box.x + dx, y: box.y + dy };
    change(clampRect(next, screen, min), true);
  }

  function close() {
    open = false;
    onclose?.();
  }
</script>

{#if mounted && open}
  {#if dock}
    {@const to = zoneRect(dock, screen)}
    <div class="ca-floating__preview" aria-hidden="true" style="--ca-floating-x:{to.x}px;--ca-floating-y:{to.y}px;--ca-floating-w:{to.width}px;--ca-floating-h:{to.height}px"></div>
  {/if}
  <!-- The landmark is the wrapper: a <dialog> may not take another role. It has no box, its child is fixed. -->
  <aside aria-labelledby="{uid}-title">
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <dialog
    {...rest}
    bind:this={dialog}
    class="ca-floating {className}"
    aria-labelledby="{uid}-title"
    aria-describedby={mode === 'expanded' ? undefined : `${uid}-keys`}
    data-mode={mode}
    style="--ca-floating-x:{box.x}px;--ca-floating-y:{box.y}px;--ca-floating-w:{box.width}px;--ca-floating-h:{box.height}px;{style ?? ''}"
    onkeydown={chain(onkeydown, key)}
  >
    <!-- Pointer-only drag surface; the keyboard moves the window with Alt+arrows. -->
    <div role="presentation" class="ca-floating__header" onpointerdown={drag}>
      <h2 id="{uid}-title" class="ca-floating__title">{title}</h2>
      <span id="{uid}-keys" class="ca-sr-only">{t().floatingWindow.keys}</span>
      {#if actions}{@render actions()}{/if}
      <button type="button" class="ca-layer-close" aria-label={mode === 'minimized' ? t().floatingWindow.restore : t().floatingWindow.minimize} onclick={() => (mode = mode === 'minimized' ? 'window' : 'minimized')}>
        {#if mode === 'minimized'}<SquareArrowOutUpRight size={16} aria-hidden="true" />{:else}<Minus size={16} aria-hidden="true" />{/if}
      </button>
      <button type="button" class="ca-layer-close" aria-label={mode === 'expanded' ? t().floatingWindow.collapse : t().floatingWindow.expand} onclick={() => (mode = mode === 'expanded' ? 'window' : 'expanded')}>
        {#if mode === 'expanded'}<Minimize2 size={16} aria-hidden="true" />{:else}<Maximize2 size={16} aria-hidden="true" />{/if}
      </button>
      <button type="button" class="ca-layer-close" aria-label={t().floatingWindow.close} onclick={close}>
        <X size={16} aria-hidden="true" />
      </button>
    </div>
    <div class="ca-floating__body">{@render children()}</div>
    {#if windowed}
      {#each ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'] as const as edge (edge)}
        <div class="ca-x-floating-edge" data-edge={edge} aria-hidden="true" onpointerdown={(e) => resize(e, edge)}></div>
      {/each}
    {/if}
  </dialog>
  </aside>
{/if}
