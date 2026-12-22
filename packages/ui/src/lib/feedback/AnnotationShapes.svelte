<script lang="ts">
  /** The preview of the annotations over the picture, in its own pixels. Internal: `AnnotationEditor` uses it. */
  import { ANNOTATION_COLOR, arrowHead, fontFor, HIDE_COLOR, normalizeRect, stacked, strokeFor, type Point, type Shape } from './annotate.js';

  let { shapes, size }: { shapes: readonly Shape[]; size: { w: number; h: number } } = $props();

  const px = (p: Point) => ({ x: p.x * size.w, y: p.y * size.h });
  const sw = $derived(strokeFor(size.w));
</script>

<svg class="ca-annot__svg" viewBox="0 0 {size.w} {size.h}" aria-hidden="true">
  {#each stacked(shapes) as s, i (i)}
    {#if s.kind === 'rect' || s.kind === 'hide'}
      {@const r = normalizeRect(s.a, s.b)}
      {@const hide = s.kind === 'hide'}
      <rect x={r.x * size.w} y={r.y * size.h} width={r.w * size.w} height={r.h * size.h} fill={hide ? HIDE_COLOR : 'none'} stroke={hide ? HIDE_COLOR : ANNOTATION_COLOR} stroke-width={hide ? 1 : sw} stroke-linejoin="round" />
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
