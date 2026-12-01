<script lang="ts">
  import type { HTMLCanvasAttributes } from 'svelte/elements';
  import { useCanvas } from '../context.js';
  import { pageThemeState } from '../theme.svelte.js';
  import { paintBoard } from './paint.js';
  import '../canvas.css';

  // The Canvas2D layer: draws the nodes `layered` of the canvas in one <canvas>, under the DOM nodes.
  // It redraws once per frame when the camera, the nodes or the theme change, and only what is near the viewport.

  /** Other attributes go to the root `<canvas>`. */
  interface Props extends Omit<HTMLCanvasAttributes, 'class' | 'children' | 'aria-hidden'> {
    class?: string;
  }

  let { class: className = '', ...rest }: Props = $props();

  const canvas = useCanvas();
  let el = $state<HTMLCanvasElement>();
  const theme = pageThemeState();
  let frame = 0;
  /** Paints counted for tests and the benchmark: one per frame that changed something. */
  let painted = $state(0);
  /** How many items the last paint drew. */
  let drawn = $state(0);

  $effect(() => {
    const target = el;
    const { width, height } = canvas.size;
    const camera = canvas.o.camera();
    const nodes = canvas.layerNodes;
    const colors = theme.current;
    if (!target || width === 0) return;
    const dpr = window.devicePixelRatio || 1;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      if (target.width !== Math.round(width * dpr) || target.height !== Math.round(height * dpr)) {
        target.width = Math.round(width * dpr);
        target.height = Math.round(height * dpr);
      }
      const ctx = target.getContext('2d');
      if (!ctx) return;
      paintBoard(ctx, nodes, { camera, size: { width, height }, dpr, palette: colors, font: getComputedStyle(target).fontFamily });
      drawn = nodes.length;
      painted++;
    });
    return () => cancelAnimationFrame(frame);
  });
</script>

<canvas {...rest} bind:this={el} class="ca-canvas__shapes {className}" aria-hidden="true" data-painted={painted} data-drawn={drawn}></canvas>
