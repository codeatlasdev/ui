<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { Map as MapIcon, Maximize, Minus, Plus } from '@lucide/svelte';
  import { rovingFocus } from '../primitives/index.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import { canvas as canvasMessages } from '../i18n/groups/canvas.js';
  import IconButton from '../components/Button/IconButton.svelte';
  import { useCanvas } from './context.js';
  import './canvas.css';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'role' | 'aria-label'> {
    /** Show the button that shows and hides the minimap. Default true. */
    minimapToggle?: boolean;
    class?: string;
  }

  let { minimapToggle = true, class: className = '', ...rest }: Props = $props();

  const t = useMessages(canvasMessages);
  const canvas = useCanvas();
  const pct = $derived(Math.round(canvas.o.camera().z * 100));
  let root = $state<HTMLElement>();

  $effect(() => (root ? rovingFocus(root, { selector: 'button', orientation: 'horizontal', loop: false }) : undefined));
</script>

<div {...rest} bind:this={root} class="ca-canvas__controls {className}" role="toolbar" aria-label={t().canvas.controls}>
  <IconButton variant="ghost" size="sm" aria-label={t().canvas.zoomOut} onclick={canvas.zoomOut}><Minus size={16} /></IconButton>
  <button type="button" class="ca-canvas__zoom" aria-label={t().canvas.zoomLevel(pct)} onclick={() => canvas.zoomBy(1 / canvas.o.camera().z)}>{pct}%</button>
  <IconButton variant="ghost" size="sm" aria-label={t().canvas.zoomIn} onclick={canvas.zoomIn}><Plus size={16} /></IconButton>
  <IconButton variant="ghost" size="sm" aria-label={t().canvas.fit} onclick={() => canvas.fit()}><Maximize size={16} /></IconButton>
  {#if minimapToggle}
    <IconButton variant="ghost" size="sm" aria-label={canvas.minimap ? t().canvas.hideMinimap : t().canvas.showMinimap} aria-pressed={canvas.minimap} onclick={canvas.toggleMinimap}><MapIcon size={16} /></IconButton>
  {/if}
</div>
