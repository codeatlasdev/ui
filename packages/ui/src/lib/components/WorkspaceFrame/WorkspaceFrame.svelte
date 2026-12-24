<script lang="ts" module>
  /** A notice as a compact chip in the bar: it takes the place of a full-width banner. */
  export interface FrameChip {
    label: string;
    /** Default `neutral`. */
    tone?: 'neutral' | 'info' | 'success' | 'warning' | 'error';
    /** Where to resolve it: the chip is a link. */
    href?: string;
    /** Or a button. */
    onclick?: () => void;
    /** The full text, in a tooltip. */
    description?: string;
  }

</script>

<script lang="ts">
  import { linkUrl } from '../../utils/safe-url.js';
  import { chain } from '../../utils/chain.js';
  import type { HTMLAttributes } from 'svelte/elements';
  import { ArrowLeft, X } from '@lucide/svelte';
  import type { Snippet } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { workspaceFrame } from '../../i18n/groups/workspaceFrame.js';
  import IconButton from '../Button/IconButton.svelte';
  import Sheet from '../Sheet/Sheet.svelte';
  import Tooltip from '../Tooltip/Tooltip.svelte';
  import { mediaBelow } from '../Layout/breakpoints.js';
  import { isTypingTarget } from '../../primitives/typing.js';
  import './workspace-frame.css';

  /** Other attributes go to the root `<section>`. */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'children' | 'aria-label'> {
    /** Accessible name of the workspace (a `region`). */
    label?: string;
    /** Left of the bar: the way back, a `Breadcrumb` or a switcher. */
    barStart?: Snippet;
    /** Middle of the bar: a title, a tool group. */
    barCenter?: Snippet;
    /** Right of the bar: actions. Status chips come first. */
    barEnd?: Snippet;
    /** Notices as chips. Never a full-width strip: it takes height from the work. */
    statusChips?: FrameChip[];
    /** Tools column (a row under the bar below 900px). */
    rail?: Snippet;
    /** Accessible name of the rail. */
    railLabel?: string;
    /** A side panel: a column that pushes the surface (`push`, default) or covers it (`overlay`). Below 900px it is a `Sheet`. */
    side?: Snippet;
    sideOpen?: boolean;
    sideLabel?: string;
    sideMode?: 'push' | 'overlay';
    /** Floating controls over the surface. Place each child with `data-corner="top-start | top-end | bottom-start | bottom-end"` (also `top-center`, `bottom-center`). */
    overlay?: Snippet;
    /**
     * A way out: shows a back button and makes Escape step back when nothing else used it: it closes an open side
     * panel, then leaves. Focus goes back to what opened the workspace.
     */
    onexit?: () => void;
    exitLabel?: string;
    /** Move focus to the surface when the frame appears. Default true. */
    focusOnEnter?: boolean;
    class?: string;
    /** The surface: a canvas, a board, a sheet. It gets the rest of the space and never scrolls the page. */
    children: Snippet;
  }

  let {
    label,
    barStart,
    barCenter,
    barEnd,
    statusChips = [],
    rail,
    railLabel,
    side,
    sideOpen = $bindable(false),
    sideLabel,
    sideMode = 'push',
    overlay,
    onexit,
    exitLabel,
    focusOnEnter = true,
    class: className = '',
    children,
    ...rest
  }: Props = $props();

  const t = useMessages(workspaceFrame);
  let surface = $state<HTMLElement>();
  let mobile = $state(false);

  $effect(() => {
    const mq = window.matchMedia(mediaBelow('md'));
    const sync = () => (mobile = mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  });

  // Entering moves focus to the surface (a tabindex="-1" container); leaving puts it back on the trigger.
  $effect(() => {
    if (!focusOnEnter || !surface) return;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    surface.focus({ preventScroll: true });
    return () => {
      const active = document.activeElement;
      if (trigger?.isConnected && (!active || active === document.body)) trigger.focus({ preventScroll: true });
    };
  });

  /** Closes the side panel; focus that was in it moves to the surface instead of the page body. */
  function closeSide() {
    const inside = document.activeElement?.closest('.ca-wsf__side');
    sideOpen = false;
    if (inside) surface?.focus({ preventScroll: true });
  }

  function keydown(e: KeyboardEvent) {
    if (e.key !== 'Escape' || e.defaultPrevented || !onexit) return;
    // A field keeps Escape to cancel its edit (#1836); a dialog, menu or list that is open takes it first.
    if (isTypingTarget(e.target)) return;
    if ((e.target as Element).closest('dialog, [role=dialog], [role=menu], [role=listbox], [aria-expanded=true]')) return;
    e.preventDefault();
    if (side && sideOpen) closeSide();
    else onexit();
  }

  const sideName = $derived(sideLabel ?? t().workspaceFrame.side);
</script>

<!-- Escape belongs to the whole workspace: it only sees keys that bubble from its own controls. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section {...rest}
  class="ca-wsf {className}"
  aria-label={label ?? t().workspaceFrame.label}
  data-side={side && sideOpen && !mobile ? sideMode : undefined}
  data-mobile={mobile ? '' : undefined}
  onkeydown={chain(rest.onkeydown, keydown)}
>
  <div class="ca-wsf__bar" role="toolbar" aria-label={t().workspaceFrame.bar}>
    <div class="ca-wsf__zone ca-wsf__zone--start">
      {#if onexit}
        <IconButton variant="ghost" size="sm" aria-label={exitLabel ?? t().workspaceFrame.back} onclick={onexit}><ArrowLeft size={16} /></IconButton>
      {/if}
      {@render barStart?.()}
    </div>
    <div class="ca-wsf__zone ca-wsf__zone--center">{@render barCenter?.()}</div>
    <div class="ca-wsf__zone ca-wsf__zone--end">
      {#each statusChips as chip}
        {#snippet face()}{chip.label}{/snippet}
        {#if chip.description}
          <Tooltip content={chip.description}>
            {#snippet triggerChild(props)}
              {#if chip.href}
                <a {...props} class="ca-wsf__chip" data-tone={chip.tone ?? 'neutral'} href={linkUrl(chip.href, 'WorkspaceFrame')}>{@render face()}</a>
              {:else if chip.onclick}
                <button {...props} type="button" class="ca-wsf__chip" data-tone={chip.tone ?? 'neutral'} onclick={chip.onclick}>{@render face()}</button>
              {:else}
                <span {...props} class="ca-wsf__chip" data-tone={chip.tone ?? 'neutral'}>{@render face()}</span>
              {/if}
            {/snippet}
          </Tooltip>
        {:else if chip.href}
          <a class="ca-wsf__chip" data-tone={chip.tone ?? 'neutral'} href={linkUrl(chip.href, 'WorkspaceFrame')}>{@render face()}</a>
        {:else if chip.onclick}
          <button type="button" class="ca-wsf__chip" data-tone={chip.tone ?? 'neutral'} onclick={chip.onclick}>{@render face()}</button>
        {:else}
          <span class="ca-wsf__chip" data-tone={chip.tone ?? 'neutral'}>{@render face()}</span>
        {/if}
      {/each}
      {@render barEnd?.()}
    </div>
  </div>

  {#if rail}
    <div class="ca-wsf__rail" role="group" aria-label={railLabel ?? t().workspaceFrame.rail}>{@render rail()}</div>
  {/if}

  <div bind:this={surface} class="ca-wsf__surface" tabindex="-1">
    {@render children()}
    {#if overlay}<div class="ca-wsf__overlay">{@render overlay()}</div>{/if}
  </div>

  {#if side && sideOpen}
    {#if mobile}
      <Sheet open title={sideName} onclose={() => (sideOpen = false)}>{@render side()}</Sheet>
    {:else}
      <aside class="ca-wsf__side" aria-label={sideName}>
        <div class="ca-wsf__side-head">
          <h2 class="ca-wsf__side-title">{sideName}</h2>
          <IconButton variant="ghost" size="sm" aria-label={t().workspaceFrame.close} onclick={closeSide}><X size={16} /></IconButton>
        </div>
        <div class="ca-wsf__side-body">{@render side()}</div>
      </aside>
    {/if}
  {/if}
</section>
