<script lang="ts" module>
  import type { Align, LayerPositioning, Side } from '../../primitives/index.js';

  export interface FloatingLayerProps {
    /** Element the layer is positioned against. */
    anchor: HTMLElement | null | undefined;
    open: boolean;
    /** Called when Escape / an outside press asks to close. Hints (`dismiss` false) also report `'window'` when the window loses focus or the page is hidden. */
    onDismiss?: (reason: 'escape' | 'outside' | 'focus-outside' | 'window') => void;
    side?: Side;
    align?: Align;
    sideOffset?: number;
    sameWidth?: boolean;
    /** Close on focus leaving the layer. Default false (menus and popovers keep focus explicit). */
    focusOutside?: boolean;
    /** Extra elements treated as inside (the trigger is always excluded). */
    exclude?: () => Element[];
    /** Classes on the layer element (carries `data-state`, `data-side`, `data-align`). */
    class?: string;
    /** Blur role of the layer (`overlay`, `tooltip`, ...): `surface.css` paints it from the theme's tokens. */
    blur?: 'overlay' | 'tooltip';
    role?: string;
    id?: string;
    'aria-label'?: string;
    'aria-labelledby'?: string;
    'aria-orientation'?: 'vertical' | 'horizontal';
    tabindex?: number;
    /** Receives the layer element (to focus it, query items, etc.). */
    ref?: HTMLElement | null;
    onclick?: (e: MouseEvent) => void;
    onkeydown?: (e: KeyboardEvent) => void;
    onpointerenter?: (e: PointerEvent) => void;
    onpointerleave?: (e: PointerEvent) => void;
    onfocusout?: (e: FocusEvent) => void;
    children?: import('svelte').Snippet;
    /** Runs once the layer is mounted and positioned (focus management). May return a cleanup, run when the layer closes or unmounts (cancel deferred focus moves here). */
    onMounted?: (el: HTMLElement) => void | (() => void);
    /** Set false for hints (tooltips): they never take Escape or outside presses, the trigger closes them. */
    dismiss?: boolean;
    /** Keep focus where it is on close (the caller moves it). Default: focus goes back to the anchor. */
    restoreFocus?: boolean;
    /**
     * Force a positioning path. `js` centers a layer wider than its anchor and keeps it 8px inside the window;
     * CSS anchor positioning (the default where supported) lets a wider layer start at the anchor's edge.
     */
    positioning?: LayerPositioning;
    /** Extra attributes on the layer element (`data-*` hooks a surface styles on). */
    attrs?: Record<string, string | undefined>;
    /** Render in place, `position: absolute` in the nearest positioned ancestor, outside the top layer and the layer stack. */
    inline?: boolean;
  }
</script>

<script lang="ts">
  import { untrack } from 'svelte';
  import { createPresence, openLayer } from '../../primitives/index.js';
  import '../layer-text.css';
  import './floating-layer.css';

  let {
    anchor,
    open,
    onDismiss,
    side = 'bottom',
    align = 'start',
    sideOffset = 0,
    sameWidth = false,
    focusOutside = false,
    exclude,
    class: className = '',
    blur,
    ref = $bindable(null),
    onMounted,
    dismiss = true,
    restoreFocus,
    inline = false,
    attrs,
    positioning,
    children,
    ...rest
  }: FloatingLayerProps = $props();

  const presence = createPresence(() => open);

  // The layer lives while it is `present` (through the exit animation); `open` only flips `data-state`.
  // Restoring focus is the owner's call (Escape returns it, an outside press leaves it where it went),
  // so the engine never moves it on its own here.
  $effect(() => {
    const el = ref;
    if (!el || !presence.present || !anchor) return;
    const layer = openLayer(el, {
      kind: dismiss ? 'popover' : 'hint',
      anchor,
      side,
      align,
      sideOffset,
      sameWidth,
      focusOutside,
      inline,
      positioning,
      exclude,
      // Read live: once `open` turns false the exit animation plays, and Escape / presses belong to the layer below.
      // Untracked: the stack calls this from document listeners and from other layers' effects, and a
      // tracked read there would make those effects depend on this layer's `open`.
      closing: () => untrack(() => !open),
      restoreFocus: restoreFocus ?? false,
      onDismiss: (reason) => onDismiss?.(reason),
    });
    return () => layer.close();
  });

  // A hint (tooltip, hover card) rests on a pointer position or a focus the window just lost (Cmd-Tab, another
  // Space, minimize): none of its own close events fire, so it would still be there on return. Popovers and
  // menus stay: they can hold a form.
  $effect(() => {
    if (dismiss || !open) return;
    const away = () => onDismiss?.('window');
    const hidden = () => document.visibilityState === 'hidden' && away();
    window.addEventListener('blur', away);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('blur', away);
      document.removeEventListener('visibilitychange', hidden);
    };
  });

  // The returned cleanup runs when the layer closes or unmounts, so work deferred from `onMounted`
  // (a frame-delayed focus move) can never outlive the open state and steal focus back from the trigger.
  $effect(() => {
    const el = ref;
    if (el && open) return onMounted?.(el);
  });
</script>

{#if presence.present}
  <!-- Inert while it closes (#1801): it paints its exit but takes no press (hit-tested as `pointer-events: none`),
       no focus and leaves the accessibility tree, as a released modal does. -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div
    {...attrs}
    bind:this={ref}
    {@attach presence.ref}
    class="ca-floating {inline ? 'ca-floating--inline' : ''} {className}"
    data-ca-blur={blur}
    data-state={open ? 'open' : 'closed'}
    inert={!open}
    data-side={side}
    data-align={align}
    id={rest.id}
    role={rest.role}
    aria-label={rest['aria-label']}
    aria-labelledby={rest['aria-labelledby']}
    aria-orientation={rest['aria-orientation']}
    tabindex={rest.tabindex}
    onclick={rest.onclick}
    onkeydown={rest.onkeydown}
    onpointerenter={rest.onpointerenter}
    onpointerleave={rest.onpointerleave}
    onfocusout={rest.onfocusout}
  >
    {@render children?.()}
  </div>
{/if}
