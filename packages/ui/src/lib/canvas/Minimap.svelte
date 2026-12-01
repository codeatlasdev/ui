<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { useMessages } from '../i18n/state.svelte.js';
  import { canvas as canvasMessages } from '../i18n/groups/canvas.js';
  import { useCanvas } from './context.js';
  import './canvas.css';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'aria-hidden'> {
    class?: string;
  }

  let { class: className = '', ...rest }: Props = $props();

  const t = useMessages(canvasMessages);
  const canvas = useCanvas();

  const view = $derived(canvas.view);
  // The map shows every node and the viewport, so the viewport rectangle never leaves it.
  const bounds = $derived.by(() => {
    let minX = view.x;
    let minY = view.y;
    let maxX = view.x + view.width;
    let maxY = view.y + view.height;
    for (const n of canvas.o.doc().nodes) {
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + n.width);
      maxY = Math.max(maxY, n.y + n.height);
    }
    const pad = Math.max(maxX - minX, maxY - minY) * 0.04;
    return { x: minX - pad, y: minY - pad, w: maxX - minX + 2 * pad, h: maxY - minY + 2 * pad };
  });

  let svg = $state<SVGSVGElement>();
  let dragging = false;

  function centreOn(e: PointerEvent) {
    if (!svg) return;
    const r = svg.getBoundingClientRect();
    const k = Math.max(bounds.w / r.width, bounds.h / r.height);
    // The viewBox is centred in the element (preserveAspectRatio meet): undo the letterbox offset.
    const offX = (r.width - bounds.w / k) / 2;
    const offY = (r.height - bounds.h / k) / 2;
    const wx = bounds.x + (e.clientX - r.left - offX) * k;
    const wy = bounds.y + (e.clientY - r.top - offY) * k;
    const c = canvas.o.camera();
    canvas.setCamera({ x: canvas.size.width / 2 - wx * c.z, y: canvas.size.height / 2 - wy * c.z, z: c.z });
  }
</script>

{#if canvas.minimap}
  <!-- A pointer aid: the keyboard has arrows, Home and End and F, so the map is hidden from assistive technology. -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div {...rest} class="ca-canvas__minimap {className}" aria-hidden="true" data-nodrag>
    <svg
      bind:this={svg}
      viewBox="{bounds.x} {bounds.y} {bounds.w} {bounds.h}"
      onpointerdown={(e) => {
        dragging = true;
        (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
        centreOn(e);
      }}
      onpointermove={(e) => dragging && centreOn(e)}
      onpointerup={() => (dragging = false)}
      onpointercancel={() => (dragging = false)}
    >
      <title>{t().canvas.minimap}</title>
      {#each canvas.o.doc().nodes as n (n.id)}
        <rect class="ca-canvas__minimap-node" data-selected={canvas.selectedSet.has(n.id) ? '' : undefined} x={n.x} y={n.y} width={n.width} height={n.height} rx="6" />
      {/each}
      <rect class="ca-canvas__minimap-view" x={view.x} y={view.y} width={view.width} height={view.height} />
    </svg>
  </div>
{/if}
