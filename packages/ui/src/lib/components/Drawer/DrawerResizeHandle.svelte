<script lang="ts">
  import { untrack } from 'svelte';
  import { innerWidth } from 'svelte/reactivity/window';
  import { MediaQuery } from 'svelte/reactivity';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { mediaBelow } from '../Layout/breakpoints.js';
  import { drawer } from '../../i18n/groups/drawer.js';
  import { storageGet, storageSet } from '../../utils/local-storage.js';
  const t = useMessages(drawer);

  // The window splitter on the inner edge of a resizable side `Drawer` (#2343). Internal: a panel, no root contract.
  interface Props {
    side: 'left' | 'right';
    /** The width in px the user set; `null` while the drawer keeps its `width` prop. */
    size: number | null;
    initial: string;
    min: number;
    max: number;
    persist?: string;
    fullBleedBelow?: 'sm' | 'md' | 'lg';
  }

  let { side, size = $bindable(), initial, min, max, persist, fullBleedBelow }: Props = $props();

  const bleed = untrack(
    () => fullBleedBelow && new MediaQuery(mediaBelow(fullBleedBelow))
  );
  let el = $state<HTMLElement>();
  let drag = $state<{ x: number; width: number } | null>(null);
  // The panel never gets closer than a step of 48px to the other edge (its CSS `max-width`).
  const most = $derived(Math.max(min, Math.min(max, (innerWidth.current ?? Infinity) - 48)));
  const clamp = (width: number) => Math.round(Math.min(most, Math.max(min, width)));
  const now = $derived(clamp(size ?? (el?.parentElement?.offsetWidth || Number.parseFloat(initial) || min)));

  $effect.pre(() => {
    const saved = untrack(() => (persist && size === null ? storageGet<unknown>(persist, null) : null));
    if (typeof saved === 'number' && Number.isFinite(saved)) size = saved;
  });

  function commit() {
    if (persist && size !== null) storageSet(persist, size);
  }

  function down(e: PointerEvent) {
    if (e.button > 0) return;
    e.preventDefault();
    try {
      el?.setPointerCapture(e.pointerId);
    } catch {
      /* a synthetic pointer: the drag still tracks */
    }
    drag = { x: e.clientX, width: now };
  }
  function move(e: PointerEvent) {
    if (drag) size = clamp(drag.width + (side === 'right' ? drag.x - e.clientX : e.clientX - drag.x));
  }
  function up() {
    if (!drag) return;
    drag = null;
    commit();
  }

  function key(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const step = (e.shiftKey ? 64 : 16) * (side === 'right' ? -1 : 1);
    let next: number;
    if (e.key === 'ArrowRight') next = now + step;
    else if (e.key === 'ArrowLeft') next = now - step;
    else if (e.key === 'Home') next = min;
    else if (e.key === 'End') next = most;
    else return;
    e.preventDefault();
    size = clamp(next);
    commit();
  }
</script>

{#if !bleed?.current}
  <!-- A window splitter (WAI-ARIA APG): a focusable separator is interactive; its value is the panel width. -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
  <div
    bind:this={el}
    class="ca-drawer__resize"
    role="separator"
    tabindex="0"
    aria-orientation="vertical"
    aria-label={t().drawer.resize}
    aria-valuenow={now}
    aria-valuemin={min}
    aria-valuemax={most}
    data-side={side}
    data-active={drag ? '' : undefined}
    onpointerdown={down}
    onpointermove={move}
    onpointerup={up}
    onpointercancel={up}
    onkeydown={key}
  ></div>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-drawer__resize {
      position: absolute;
      inset-block: 0;
      width: var(--ca-space-2);
      touch-action: none;
      cursor: col-resize;
    }
    .ca-drawer__resize[data-side='right'] { left: 0; }
    .ca-drawer__resize[data-side='left'] { right: 0; }
    .ca-drawer__resize:hover { background: var(--ca-outline-default); }
    .ca-drawer__resize[data-active],
    .ca-drawer__resize:focus-visible { background: var(--ca-brand-fill); }
    @media (forced-colors: active) {
      .ca-drawer__resize:hover,
      .ca-drawer__resize[data-active],
      .ca-drawer__resize:focus-visible { background: Highlight; forced-color-adjust: none; }
    }
}
</style>
