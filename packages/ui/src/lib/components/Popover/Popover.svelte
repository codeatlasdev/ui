<script lang="ts">
  import type { Snippet } from 'svelte';
  import { uid } from '../../utils/index.js';
  import FloatingLayer from './FloatingLayer.svelte';
  import Sheet from '../Sheet/Sheet.svelte';
  import { createTriggerProps, tabIntoPopup } from './trigger.js';
  import { mediaBelow } from '../Layout/breakpoints.js';

  interface Props {
    class?: string;
    /** Non-interactive trigger content (text, icon). Wrapped in the popover's own button. */
    trigger?: Snippet;
    /** Interactive trigger (a Button/IconButton): receives the trigger `props` to spread onto it. */
    triggerChild?: Snippet<[Record<string, unknown>]>;
    /** Popover content. Receives `close`, which closes the popover and returns focus to the trigger. */
    children?: Snippet<[{ close: () => void }]>;
    /** Bindable. Whether the popover is open. */
    open?: boolean;
    /** Called when the user opens or closes the popover (not when the bound value is set from code). */
    onOpenChange?: (open: boolean) => void;
    side?:       'top' | 'right' | 'bottom' | 'left';
    align?:      'start' | 'center' | 'end';
    sideOffset?: number;
    /** Render inside its container (absolute, no top layer, no outside-press dismissal) so it follows a `data-preset` island. Escape closes it from inside. Default false. */
    inline?:     boolean;
    /** `compact` sets 8px padding for menu-like content (`--ca-popover-padding` still wins). Default `default`. */
    density?:    'default' | 'compact';
    /**
     * `sheet`: below 900px the content opens in a bottom `Sheet` (full width, handle, close button,
     * Back closes it) instead of a panel anchored to the trigger, which on a phone covers what sits
     * beside it. Same trigger, body and `open`; from 900px it is the popover. Needs `title`. Default `popover`.
     */
    mobile?:     'popover' | 'sheet';
    /** Title of the sheet in `mobile="sheet"` (its accessible name). */
    title?:      string;
    /** Accessible name of the panel. Without it the panel is named by its trigger's text. */
    label?:      string;
  }

  let {
    class: className = '',
    trigger,
    triggerChild,
    children,
    open = $bindable(false),
    onOpenChange,
    side       = 'bottom',
    align      = 'center',
    sideOffset = 8,
    inline     = false,
    density    = 'default',
    mobile     = 'popover',
    title,
    label,
  }: Props = $props();

  // The sheet takes over below 900px. Server and first render are the popover (closed: nothing to
  // mismatch); the query only decides what opens.
  let narrow = $state(false);
  $effect(() => {
    if (mobile !== 'sheet') return;
    const mq = matchMedia(mediaBelow('md'));
    const sync = () => (narrow = mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  });
  const asSheet = $derived(mobile === 'sheet' && narrow);

  const id = uid('pop');
  let anchor = $state<HTMLElement | null>(null);
  let content = $state<HTMLElement | null>(null);

  function setOpen(next: boolean) {
    if (next === open) return;
    open = next;
    onOpenChange?.(next);
  }

  const makeTrigger = createTriggerProps((el) => (anchor = el));
  const triggerAttrs = $derived(
    makeTrigger({ id: `${id}-trigger`, popup: 'dialog', open, controls: `${id}-content`, onToggle: () => setOpen(!open), onKeydown: (e) => open && tabIntoPopup(e, content) })
  );

  function close(restoreFocus: boolean) {
    setOpen(false);
    if (restoreFocus) anchor?.focus({ preventScroll: true });
  }

</script>

{#if triggerChild}
  {@render triggerChild(triggerAttrs)}
{:else if trigger}
  <button type="button" class="ca-popover__trigger" {...triggerAttrs}>
    {@render trigger()}
  </button>
{/if}

{#if asSheet}
  <Sheet bind:open={() => open, (next) => setOpen(next)} title={title ?? ''} class={className}>
    {@render children?.({ close: () => close(true) })}
  </Sheet>
{:else}
<FloatingLayer
  {anchor}
  {open}
  {side}
  {align}
  {sideOffset}
  {inline}
  bind:ref={content}
  id="{id}-content"
  role="dialog"
  tabindex={-1}
  aria-label={label}
  aria-labelledby={label ? undefined : `${id}-trigger`}
  class="ca-popover-content glass-overlay {density === 'compact' ? 'ca-popover-content--compact' : ''} {className}"
  onDismiss={(reason) => close(reason === 'escape')}
>
  {@render children?.({ close: () => close(true) })}
</FloatingLayer>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    :global(.ca-popover__trigger) {
      display: inline-flex;
      background: transparent;
      border: none;
      padding: 0;
      cursor: pointer;
    }

    /* Tokens (all optional): --ca-popover-padding, --ca-popover-radius, --ca-popover-max-width, --ca-popover-bg.
       The fill falls back to the material's --ca-overlay-bg, so reduced transparency still wins. */
    :global(.ca-popover-content) {
      border-radius: var(--ca-popover-radius, var(--ca-radius-lg));
      padding: var(--ca-popover-padding, var(--ca-space-4));
      max-width: var(--ca-popover-max-width, 320px);
      background-color: var(--ca-popover-bg, var(--ca-overlay-bg));
      animation: ca-popover-in var(--ca-enter-fast) var(--ca-ease-decelerate);
    }

    :global(.ca-popover-content--compact) {
      padding: var(--ca-popover-padding, var(--ca-space-2));
    }

    :global(.ca-popover-content[data-state='closed']) {
      animation: ca-popover-out var(--ca-enter-fast) var(--ca-ease-standard) both;
    }

    @keyframes ca-popover-in {
      from { opacity: 0; transform: scale(0.96); }
      to { opacity: 1; transform: scale(1); }
    }

    @keyframes ca-popover-out {
      from { opacity: 1; transform: scale(1); }
      to { opacity: 0; transform: scale(0.96); }
    }
}
</style>
