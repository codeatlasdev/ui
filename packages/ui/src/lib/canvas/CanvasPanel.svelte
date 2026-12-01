<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import './canvas.css';

  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
    /** Corner or edge of the canvas the panel floats at. Panels in one position stack. Default `top-end`. */
    position?: 'top-start' | 'top-center' | 'top-end' | 'bottom-start' | 'bottom-center' | 'bottom-end';
    class?: string;
    children?: Snippet;
  }

  let { position = 'top-end', class: className = '', children, ...rest }: Props = $props();
</script>

<!-- Panels sit over the canvas, so a pointer on them never starts a pan or a marquee. -->
<div {...rest} class="ca-canvas__panel {className}" data-position={position} data-nodrag>
  {@render children?.()}
</div>
