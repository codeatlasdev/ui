<script lang="ts">
  import { Maximize2, Minimize2, Minus, PanelRight, PictureInPicture2, SquareArrowOutUpRight } from '@lucide/svelte';
  import { floatingWindow } from '../../i18n/groups/floatingWindow.js';
  import { useMessages } from '../../i18n/state.svelte.js';

  /** The dock, minimize and expand buttons of the header. */
  let { pushable, mode = $bindable(), docked = $bindable() }: {
    pushable: boolean;
    mode: 'window' | 'expanded' | 'minimized';
    docked: 'left' | 'right' | null;
  } = $props();

  const t = useMessages(floatingWindow);
</script>

{#if pushable && mode === 'window'}
  <button type="button" class="ca-layer-close" aria-label={docked ? t().floatingWindow.undock : t().floatingWindow.dock} onclick={() => (docked = docked ? null : 'right')}>
    {#if docked}<PictureInPicture2 size={16} aria-hidden="true" />{:else}<PanelRight size={16} aria-hidden="true" />{/if}
  </button>
{/if}
<button type="button" class="ca-layer-close" aria-label={mode === 'minimized' ? t().floatingWindow.restore : t().floatingWindow.minimize} onclick={() => (mode = mode === 'minimized' ? 'window' : 'minimized')}>
  {#if mode === 'minimized'}<SquareArrowOutUpRight size={16} aria-hidden="true" />{:else}<Minus size={16} aria-hidden="true" />{/if}
</button>
<button type="button" class="ca-layer-close" aria-label={mode === 'expanded' ? t().floatingWindow.collapse : t().floatingWindow.expand} onclick={() => (mode = mode === 'expanded' ? 'window' : 'expanded')}>
  {#if mode === 'expanded'}<Minimize2 size={16} aria-hidden="true" />{:else}<Maximize2 size={16} aria-hidden="true" />{/if}
</button>
