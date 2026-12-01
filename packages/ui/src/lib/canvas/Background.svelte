<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { useCanvas } from './context.js';
  import './canvas.css';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'aria-hidden'> {
    class?: string;
    /** `dots` (default), `lines` or `cross`. */
    variant?: 'dots' | 'lines' | 'cross';
    /** Distance between marks, in world units. Default 24. */
    gap?: number;
  }

  let { class: className = '', variant = 'dots', gap = 24, style, ...rest }: Props = $props();

  const canvas = useCanvas();
  const camera = $derived(canvas.o.camera());
  const step = $derived(gap * camera.z);
  // Marks closer than 8px are noise: the grid fades out instead of becoming a gray wash.
  const dense = $derived(step < 8);
</script>

<div {...rest}
  class="ca-canvas__bg {className}"
  data-variant={variant}
  data-dense={dense ? '' : undefined}
  style="--ca-bg-step:{step}px;--ca-bg-x:{camera.x}px;--ca-bg-y:{camera.y}px;{style ?? ''}"
  aria-hidden="true"
></div>
