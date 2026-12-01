<script lang="ts">
  import { useCanvas } from './context.js';
  import './canvas.css';

  interface Props {
    /** `dots` (default), `lines` or `cross`. */
    variant?: 'dots' | 'lines' | 'cross';
    /** Distance between marks, in world units. Default 24. */
    gap?: number;
  }

  let { variant = 'dots', gap = 24 }: Props = $props();

  const canvas = useCanvas();
  const camera = $derived(canvas.o.camera());
  const step = $derived(gap * camera.z);
  // Marks closer than 8px are noise: the grid fades out instead of becoming a gray wash.
  const dense = $derived(step < 8);
</script>

<div
  class="ca-canvas__bg"
  data-variant={variant}
  data-dense={dense ? '' : undefined}
  style="--ca-bg-step:{step}px;--ca-bg-x:{camera.x}px;--ca-bg-y:{camera.y}px"
  aria-hidden="true"
></div>
