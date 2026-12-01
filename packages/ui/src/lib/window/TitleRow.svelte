<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import CaptionButtons from './CaptionButtons.svelte';
  import { type WindowProbe, windowChrome } from './plan.js';

  /**
   * TitleRow: the one row at the top of a desktop window, on every OS (#1315). Drawn by the page: no
   * native bar below it, no menubar band, never an empty strip. Drag region (Tauri and Electron),
   * double-click to maximize, caption buttons by the platform probe. Height `--ca-title-row`
   * (Windows 32, macOS 38, Linux 40 px); inline padding `--ca-window-pad`.
   *
   * <TitleRow probe={{ os: 'linux', buttonLayout }} {maximized} {onminimize} {onmaximize} {onclose}>
   *   {#snippet leading()}…{/snippet}
   *   {#snippet title()}Atlas{/snippet}
   *   {#snippet trailing()}<AppMenu {commands} onselect={run} />{/snippet}
   * </TitleRow>
   */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'children' | 'title'> {
    /** What the shell knows: `os`, `tiling`, `buttonLayout`, `prefersReducedTransparency`. Never sniffed from `navigator.platform`. */
    probe: WindowProbe;
    /** The window is maximized: the maximize button reads "Restore". */
    maximized?: boolean;
    onminimize?: () => void;
    /** Called by the maximize button and by a double click on the row. */
    onmaximize?: () => void;
    onclose?: () => void;
    /** Before the title: a sidebar toggle, back and forward. */
    leading?: Snippet;
    /** The window title; takes the space left and truncates. */
    title?: Snippet;
    /** After the title: the `⋯` app menu, search, a status. */
    trailing?: Snippet;
    class?: string;
  }
  let {
    probe,
    maximized = false,
    onminimize,
    onmaximize,
    onclose,
    leading,
    title,
    trailing,
    class: className = '',
    ...rest
  }: Props = $props();

  const plan = $derived(windowChrome(probe));
  const glyphs = $derived(plan.glyphs === 'symbolic' ? 'symbolic' : 'windows');

  const INTERACTIVE = 'button, a, input, select, textarea, [role="menuitem"], [role="button"], [contenteditable]';
  function dblclick(e: MouseEvent) {
    if (!plan.doubleClickMaximizes) return;
    if ((e.target as Element).closest(INTERACTIVE)) return;
    onmaximize?.();
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<header
  {...rest}
  class="ca-title-row {className}"
  data-os={probe.os}
  data-tiling={probe.tiling ? '' : undefined}
  data-opaque={plan.opaque ? '' : undefined}
  data-caption-start={plan.captions.start.length ? '' : undefined}
  data-caption-end={plan.captions.end.length ? '' : undefined}
  data-tauri-drag-region
  ondblclick={dblclick}
>
  {#if plan.captions.start.length}
    <CaptionButtons buttons={plan.captions.start} {glyphs} {maximized} {onminimize} {onmaximize} {onclose} />
  {/if}
  {#if leading}<div class="ca-title-row__slot">{@render leading()}</div>{/if}
  <div class="ca-title-row__title" data-tauri-drag-region>{@render title?.()}</div>
  {#if trailing}<div class="ca-title-row__slot">{@render trailing()}</div>{/if}
  {#if plan.captions.end.length}
    <CaptionButtons buttons={plan.captions.end} {glyphs} {maximized} {onminimize} {onmaximize} {onclose} />
  {/if}
</header>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* Row height by OS. :where() keeps this at zero specificity: any rule of the app overrides it. */
    :where(.ca-title-row[data-os='windows']) { --ca-title-row: 32px; }
    :where(.ca-title-row[data-os='macos']) { --ca-title-row: 38px; }
    :where(.ca-title-row[data-os='linux']) { --ca-title-row: 40px; }

    .ca-title-row {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: var(--ca-space-2);
      width: 100%;
      height: var(--ca-title-row);
      padding-inline: var(--ca-window-pad, var(--ca-space-3));
      background: color-mix(in oklab, var(--ca-chrome-surface) 88%, transparent);
      color: var(--ca-text-primary);
      box-shadow: inset 0 calc(var(--ca-border-width) * -1) 0 var(--ca-outline-subtle);
      -webkit-app-region: drag;
      user-select: none;
      -webkit-user-select: none;
    }
    .ca-title-row[data-opaque] { background: var(--ca-chrome-surface); }
    /* Caption buttons reach the window edge: no padding on their side. */
    .ca-title-row[data-caption-start] { padding-inline-start: 0; }
    .ca-title-row[data-caption-end] { padding-inline-end: 0; }
    /* macOS draws its traffic lights over the row's start: leave their room. */
    .ca-title-row[data-os='macos'] { padding-inline-start: var(--ca-traffic-lights, 78px); }

    .ca-title-row__slot { display: flex; align-items: center; gap: var(--ca-space-1); flex: none; }
    .ca-title-row__title {
      flex: 1 1 auto;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: var(--ca-font-size-body2);
      font-weight: var(--ca-font-weight-medium);
      text-align: center;
    }
    .ca-title-row :global(:is(button, a, input, select, textarea, [role='menuitem'], [role='button'])) {
      -webkit-app-region: no-drag;
    }
    @media (forced-colors: active) {
      .ca-title-row { border-bottom: 1px solid CanvasText; }
    }
}
</style>
