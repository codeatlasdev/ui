<script lang="ts">
  import { safeColor } from '../../utils/safe-color.js';
  import type { HTMLAttributes } from 'svelte/elements';
  import { useCanvas } from '../context.js';
  import type { RemoteCursor } from './presence.js';
  import '../canvas.css';

  // Other people's pointers, drawn over the canvas through its camera. Decorative: the board's content is the
  // document, which assistive technology reads; a pointer position carries nothing to a screen reader.

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'aria-hidden'> {
    class?: string;
    cursors: RemoteCursor[];
  }

  let { class: className = '', cursors, ...rest }: Props = $props();
  const canvas = useCanvas();
  const camera = $derived(canvas.o.camera());
</script>

<div {...rest} class="ca-canvas__cursors {className}" aria-hidden="true">
  {#each cursors as c (c.id)}
    <div class="ca-canvas__cursor" style="--ca-cursor-x:{c.x * camera.z + camera.x}px;--ca-cursor-y:{c.y * camera.z + camera.y}px;--ca-cursor-color:{safeColor(c.color, 'RemoteCursors')}">
      <svg viewBox="0 0 16 16" width="16" height="16"><path d="M1 1 L1 13 L4.5 9.5 L7 15 L9 14 L6.5 8.5 L11.5 8.5 Z" /></svg>
      {#if c.name}<span class="ca-canvas__cursor-name">{c.name}</span>{/if}
    </div>
  {/each}
</div>
