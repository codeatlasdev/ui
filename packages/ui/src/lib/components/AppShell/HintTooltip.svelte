<script lang="ts">
  // The hover and focus hint of the shell's navigation (`RailTooltip`, `NavTooltip`): one set of listeners on the
  // `dock`, not one per control. Opens after 400ms of hover (at once while sweeping from one to the next) and
  // immediately on keyboard focus, never for touch, and Escape closes it.
  import { modalBlocks } from '../../primitives/index.js';
  import FloatingLayer from '../Popover/FloatingLayer.svelte';
  import Kbd from '../Kbd/Kbd.svelte';

  interface Props {
    dock: HTMLElement | null;
    /** The controls inside `dock` that have a hint. */
    selector: string;
    content: (el: HTMLElement) => { label?: string; description?: string; shortcut?: string } | undefined;
    delay?: number;
    /** Space between the control and the hint, in px. */
    offset?: number;
  }

  let { dock, selector, content, delay = 400, offset = 12 }: Props = $props();

  const SWEEP_MS = 300;
  const uid = $props.id();
  const id = `${uid}-tip`;
  let anchor = $state<HTMLElement | null>(null);
  let open = $state(false);
  let lastClosedAt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  // A press focuses the button: that focus is the pointer's, not the keyboard's, and shows no tooltip.
  let pointerFocus = false;

  const tip = $derived(anchor ? content(anchor) : undefined);

  const iconAt = (el: EventTarget | null) => (el as Element | null)?.closest?.<HTMLElement>(selector) ?? null;

  function show(el: HTMLElement | null) {
    clearTimeout(timer);
    if (el === anchor && open) return;
    hide();
    if (!el) return;
    anchor = el;
    open = true;
  }
  function hide() {
    clearTimeout(timer);
    // A pending or spent timer must not count as "already intending" this control.
    timer = undefined;
    if (open) lastClosedAt = performance.now();
    open = false;
  }
  function intend(el: HTMLElement | null) {
    if (el === anchor && (open || timer)) return;
    hide();
    if (!el) return;
    const wait = performance.now() - lastClosedAt < SWEEP_MS ? 0 : delay;
    anchor = el;
    if (wait <= 0) open = true;
    else timer = setTimeout(() => (open = true), wait);
  }

  $effect(() => {
    const el = dock;
    if (!el) return;
    const on = (type: string, fn: (e: any) => void) => {
      el.addEventListener(type, fn);
      return () => el.removeEventListener(type, fn);
    };
    const offs = [
      // Real pointer movement, not pointerenter: icons that move under a resting cursor fire enter by themselves.
      on('pointermove', (e: PointerEvent) => {
        const b = iconAt(e.target);
        if (e.pointerType !== 'touch' && !(b && modalBlocks(b))) intend(b);
      }),
      on('pointerleave', () => hide()),
      on('pointerdown', () => {
        pointerFocus = true;
        hide();
      }),
      on('focusin', (e: FocusEvent) => {
        if (!pointerFocus) show(iconAt(e.target));
      }),
      on('focusout', () => {
        pointerFocus = false;
        hide();
      }),
      on('keydown', (e: KeyboardEvent) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation();
          hide();
        }
      }),
    ];
    return () => {
      clearTimeout(timer);
      for (const off of offs) off();
    };
  });

  // The open tooltip is the description of the icon it points at.
  $effect(() => {
    const el = anchor;
    // A row that already points at its own description (`NavItem.description`) keeps it.
    if (!el || !open || !tip || el.hasAttribute('aria-describedby')) return;
    el.setAttribute('aria-describedby', id);
    return () => el.removeAttribute('aria-describedby');
  });
</script>

{#if tip}
  <FloatingLayer
    {anchor}
    {open}
    side="right"
    align="center"
    sideOffset={offset}
    dismiss={false}
    onDismiss={hide}
    {id}
    role="tooltip"
    class="ca-rail-tip"
    blur="tooltip"
  >
    {#if tip.label}<span class="ca-rail-tip__label">{tip.label}</span>{/if}
    {#if tip.shortcut}<Kbd class="ca-rail-tip__kbd">{tip.shortcut}</Kbd>{/if}
    {#if tip.description}<span class="ca-rail-tip__description">{tip.description}</span>{/if}
  </FloatingLayer>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* Same surface as `Tooltip` (inverse, near-opaque: --ca-tooltip-fg needs it to reach AA), 192px wide at most. */
    :global(.ca-rail-tip) {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: var(--ca-space-1) var(--ca-space-2);
      max-width: var(--ca-rail-tip-max-width, calc(var(--ca-space-unit) * 48));
      padding: var(--ca-space-1-5) var(--ca-space-2-5);
      background: var(--ca-tooltip-bg);
      border: var(--ca-border-width) solid var(--ca-glass-border);
      border-radius: var(--ca-radius-sm);
      box-shadow: var(--ca-shadow-md);
      color: var(--ca-tooltip-fg);
      font-size: var(--ca-font-size-caption);
      line-height: var(--ca-line-height-body);
    }
    :global(.ca-rail-tip__label) { font-weight: var(--ca-font-weight-medium); }
    :global(.ca-rail-tip__description) { flex-basis: 100%; }
    :global(.ca-rail-tip .ca-kbd) {
      color: inherit;
      border-color: currentColor;
      background: transparent;
    }
}
</style>
