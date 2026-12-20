<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { MoveUpRight, Square, Type, Undo2 } from '@lucide/svelte';
  import Button from '../components/Button/Button.svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { feedbackPanel } from '../i18n/groups/feedbackPanel.js';
  import { announce } from '../utils/announce.js';
  import { clamp01 } from '../utils/math.js';
  import {
    ANNOTATION_COLOR,
    arrowHead,
    fontFor,
    moveCursor,
    normalizeRect,
    renderAnnotated,
    strokeFor,
    type Point,
    type Shape,
  } from './annotate.js';
  const t = useMessages(feedbackPanel);

  /**
   * AnnotationEditor: draw rectangles, arrows and text on a screenshot, by pointer (touch included) or by
   * keyboard. Focus the drawing area; the arrow keys move a pointer (1%, Shift 10%), Enter sets the first
   * corner and, on a second press, finishes the shape (the Text tool opens a field instead), Escape cancels
   * the field or shape in progress or, with none, the editor. `onsave` gets the picture with the shapes burnt in.
   *
   * <AnnotationEditor src={url} onsave={(png) => (shot = png)} oncancel={() => (editing = false)} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'oncancel' | 'class'> {
    class?: string;
    /** Address of the screenshot (an object URL). */
    src: string;
    onsave: (png: Blob) => void;
    oncancel: () => void;
  }
  let { class: className = '', src, onsave, oncancel, ...rest }: Props = $props();

  type Tool = 'rect' | 'arrow' | 'text';
  let tool = $state<Tool>('rect');
  let shapes = $state<Shape[]>([]);
  let size = $state({ w: 1600, h: 900 });
  let cursor = $state<Point>({ x: 0.5, y: 0.5 });
  let anchor = $state<Point | null>(null);
  let typing = $state<Point | null>(null);
  let saving = $state(false);
  let root = $state<HTMLElement>();
  let surface = $state<HTMLElement>();
  let field = $state<HTMLInputElement>();

  const uid = $props.id();
  const hintId = `${uid}-hint`;
  const label = (kind: Tool) => t().feedbackPanel[kind === 'rect' ? 'rectangle' : kind === 'arrow' ? 'arrow' : 'text'];
  const TOOLS = [
    { id: 'rect', icon: Square },
    { id: 'arrow', icon: MoveUpRight },
    { id: 'text', icon: Type },
  ] as const;

  function at(e: PointerEvent): Point {
    const r = (surface as HTMLElement).getBoundingClientRect();
    return { x: clamp01((e.clientX - r.left) / r.width), y: clamp01((e.clientY - r.top) / r.height) };
  }

  function add(shape: Shape) {
    shapes.push(shape);
    announce(t().feedbackPanel.added(label(shape.kind), shapes.length));
  }

  function finish(from: Point, to: Point) {
    if (tool === 'text') return;
    // A press with no drag is a mis-tap, not a shape.
    if (Math.hypot((to.x - from.x) * size.w, (to.y - from.y) * size.h) < 6) return;
    add({ kind: tool, a: from, b: to });
  }

  function down(e: PointerEvent) {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    surface?.focus({ preventScroll: true });
    try {
      surface?.setPointerCapture(e.pointerId);
    } catch {
      // A pointer the browser no longer tracks cannot be captured; the surface still gets the release.
    }
    cursor = at(e);
    if (tool === 'text') {
      typing = cursor;
      anchor = null;
      queueMicrotask(() => field?.focus());
    } else anchor = cursor;
  }
  function move(e: PointerEvent) {
    if (anchor || e.pointerType === 'mouse') cursor = at(e);
  }
  function up(e: PointerEvent) {
    if (!anchor || !e.isPrimary) return;
    const from = anchor;
    anchor = null;
    finish(from, at(e));
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      cursor = moveCursor(cursor, e.key, e.shiftKey);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (tool === 'text') {
        typing = cursor;
        queueMicrotask(() => field?.focus());
      } else if (!anchor) {
        anchor = cursor;
        announce(t().feedbackPanel.started);
      } else {
        const from = anchor;
        anchor = null;
        finish(from, cursor);
      }
    }
  }

  // Escape is taken in the capture phase of the window, before the dialog's layer sees it: the layer would
  // close the whole panel and the drawing with it. First the field, then the shape in progress, then the editor.
  $effect(() => {
    const onEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !root?.contains(e.target as Node)) return;
      // The layer skips an Escape that is already prevented.
      e.preventDefault();
      if (typing) {
        typing = null;
        surface?.focus();
      } else if (anchor) anchor = null;
      else oncancel();
    };
    window.addEventListener('keydown', onEscape, true);
    return () => window.removeEventListener('keydown', onEscape, true);
  });

  function commitText(e: KeyboardEvent) {
    if (e.key === 'Enter') {
      e.preventDefault();
      const text = field?.value.trim();
      if (text && typing) add({ kind: 'text', at: typing, text });
      typing = null;
      surface?.focus();
    }
  }

  async function save() {
    saving = true;
    try {
      onsave(await renderAnnotated(src, shapes));
    } finally {
      saving = false;
    }
  }

  const px = (p: Point) => ({ x: p.x * size.w, y: p.y * size.h });
  const preview = $derived<Shape | null>(anchor && tool !== 'text' ? { kind: tool, a: anchor, b: cursor } : null);
  const sw = $derived(strokeFor(size.w));
</script>

<div {...rest} class="ca-annot {className}" bind:this={root}>
  <div class="ca-annot__tools" role="group" aria-label={t().feedbackPanel.tools}>
    {#each TOOLS as item (item.id)}
      <Button
        size="sm"
        variant={tool === item.id ? 'filled' : 'outlined'}
        tone="neutral"
        aria-pressed={tool === item.id}
        onclick={() => ((tool = item.id), (anchor = null))}
      >
        <item.icon size={16} stroke-width={2} aria-hidden="true" />
        {label(item.id)}
      </Button>
    {/each}
    <Button size="sm" variant="ghost" tone="neutral" disabled={!shapes.length} onclick={() => shapes.pop()}>
      <Undo2 size={16} stroke-width={2} aria-hidden="true" />
      {t().feedbackPanel.undo}
    </Button>
    <Button size="sm" variant="ghost" tone="neutral" disabled={!shapes.length} onclick={() => (shapes = [])}>
      {t().feedbackPanel.clear}
    </Button>
  </div>

  <p id={hintId} class="ca-annot__hint">{t().feedbackPanel.surface}</p>
  <!-- A drawing area is not a widget with a role of its own: a focusable group that takes arrow keys and pointers, with its instructions in aria-describedby. -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
  <div
    bind:this={surface}
    class="ca-annot__surface"
    role="group"
    tabindex="0"
    aria-label={t().feedbackPanel.editorTitle}
    aria-describedby={hintId}
    style="--_annot-ratio:{size.w} / {size.h}"
    onpointerdown={down}
    onpointermove={move}
    onpointerup={up}
    onpointercancel={() => (anchor = null)}
    {onkeydown}
  >
    <img
      class="ca-annot__img"
      {src}
      alt=""
      draggable="false"
      onload={(e) => {
        const img = e.currentTarget as HTMLImageElement;
        size = { w: img.naturalWidth || 1600, h: img.naturalHeight || 900 };
      }}
    />
    <svg class="ca-annot__svg" viewBox="0 0 {size.w} {size.h}" aria-hidden="true">
      {#each preview ? [...shapes, preview] : shapes as s, i (i)}
        {#if s.kind === 'rect'}
          {@const r = normalizeRect(s.a, s.b)}
          <rect x={r.x * size.w} y={r.y * size.h} width={r.w * size.w} height={r.h * size.h} fill="none" stroke={ANNOTATION_COLOR} stroke-width={sw} stroke-linejoin="round" />
        {:else if s.kind === 'arrow'}
          {@const a = px(s.a)}
          {@const b = px(s.b)}
          {@const [l, r] = arrowHead(a, b, sw * 5)}
          <path d="M{a.x} {a.y} L{b.x} {b.y} M{l.x} {l.y} L{b.x} {b.y} L{r.x} {r.y}" fill="none" stroke={ANNOTATION_COLOR} stroke-width={sw} stroke-linecap="round" stroke-linejoin="round" />
        {:else}
          {@const p = px(s.at)}
          <text x={p.x} y={p.y} dominant-baseline="hanging" font-size={fontFor(size.h)} font-weight="700" fill={ANNOTATION_COLOR} stroke="#fff" stroke-width={Math.max(3, fontFor(size.h) / 5)} paint-order="stroke">{s.text}</text>
        {/if}
      {/each}
    </svg>
    <span class="ca-annot__cursor" aria-hidden="true" style="--_annot-x:{cursor.x * 100}%;--_annot-y:{cursor.y * 100}%"></span>
    {#if typing}
      <input
        bind:this={field}
        class="ca-annot__text"
        type="text"
        aria-label={t().feedbackPanel.textInput}
        placeholder={t().feedbackPanel.textHint}
        style="--_annot-x:{typing.x * 100}%;--_annot-y:{typing.y * 100}%"
        onkeydown={commitText}
        onpointerdown={(e) => e.stopPropagation()}
      />
    {/if}
  </div>

  <div class="ca-annot__actions">
    <Button variant="ghost" tone="neutral" onclick={oncancel}>{t().feedbackPanel.discard}</Button>
    <Button loading={saving} onclick={save}>{t().feedbackPanel.done}</Button>
  </div>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  :global(.ca-annot) {
    --ca-annot-ink: rgb(229 50 43);
    --ca-annot-paper: rgb(255 255 255);
    --ca-annot-paper-fg: rgb(17 17 17);
    display: grid;
    gap: var(--ca-space-3);
  }
  :global(.ca-annot__tools) { display: flex; flex-wrap: wrap; gap: var(--ca-space-2); }
  :global(.ca-annot__hint) { margin: 0; font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
  :global(.ca-annot__surface) {
    position: relative;
    inline-size: 100%; aspect-ratio: var(--_annot-ratio);
    max-block-size: 55vh;
    margin-inline: auto;
    border: var(--ca-border-width) solid var(--ca-outline-default);
    border-radius: var(--ca-radius-md);
    overflow: hidden;
    /* The drag belongs to the drawing, not to scrolling the dialog. */
    touch-action: none;
    user-select: none;
    cursor: crosshair;
  }
  :global(.ca-annot__img), :global(.ca-annot__svg) { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; }
  :global(.ca-annot__img) { object-fit: fill; -webkit-user-drag: none; }
  :global(.ca-annot__svg) { pointer-events: none; }
  /* The keyboard pointer: a ring with a white halo so it reads on light and dark pictures. */
  :global(.ca-annot__cursor) {
    position: absolute;
    inline-size: var(--ca-space-3);
    block-size: var(--ca-space-3);
    translate: -50% -50%;
    border-radius: var(--ca-radius-pill);
    border: var(--ca-border-width-strong) solid var(--ca-annot-ink);
    box-shadow: 0 0 0 var(--ca-border-width-strong) var(--ca-annot-paper);
    pointer-events: none;
  }
  :global(.ca-annot__surface:not(:focus-visible)) > :global(.ca-annot__cursor) { opacity: 0; }
  :global(.ca-annot__cursor), :global(.ca-annot__text) { left: var(--_annot-x); top: var(--_annot-y); }
  :global(.ca-annot__text) {
    position: absolute;
    min-inline-size: 10rem;
    padding: var(--ca-space-1) var(--ca-space-2);
    border: var(--ca-border-width-strong) solid var(--ca-annot-ink);
    border-radius: var(--ca-radius-sm);
    background: var(--ca-annot-paper);
    color: var(--ca-annot-paper-fg);
    font: inherit;
  }
  :global(.ca-annot__actions) { display: flex; justify-content: flex-end; gap: var(--ca-space-2); flex-wrap: wrap; }
  @media (forced-colors: active) {
    :global(.ca-annot__surface) { border-color: CanvasText; }
  }
}
</style>
