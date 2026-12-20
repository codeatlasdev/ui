<script lang="ts">
  /**
   * Internal: the floating dialog shared by DatePicker, DateRangePicker, TimePicker and MonthPicker: a `FloatingLayer`
   * anchored under the field, so it closes on Escape / outside press, plays its exit inert and hands Escape and
   * presses to the layer below while it closes, like every other floating layer. Not exported from the package.
   */
  import type { Snippet } from 'svelte';
  import FloatingLayer from '../Popover/FloatingLayer.svelte';

  interface Props {
    open: boolean;
    /** The element the popover is positioned against (the field wrapper's trigger). */
    anchor: HTMLElement | null;
    /** Pressing it is not an "outside" press; focus returns to it on close. */
    trigger: HTMLElement | null;
    id: string;
    label: string;
    /** Role of the floating element: `dialog` (default) or `listbox` (TimePicker, whose children are the options). */
    role?: 'dialog' | 'listbox';
    /** Keydown on the floating element (a listbox owns its arrow keys). */
    onkeydown?: (e: KeyboardEvent) => void;
    onclose: () => void;
    /** Receives the content node on open, to move focus to the active day. */
    onopen?: (content: HTMLElement) => void;
    children: Snippet;
  }

  let { open, anchor, trigger, id, label, role = 'dialog', onclose, onopen, onkeydown, children }: Props = $props();
</script>

<!-- Escape returns focus to the trigger; an outside press leaves it where it went. -->
<FloatingLayer
  {anchor}
  {open}
  {id}
  {role}
  {onkeydown}
  aria-label={label}
  tabindex={-1}
  class="ca-date__content glass-overlay"
  sideOffset={6}
  exclude={() => (trigger ? [trigger] : [])}
  restoreFocus={false}
  onMounted={onopen}
  onDismiss={(reason) => {
    onclose();
    if (reason === 'escape') trigger?.focus();
  }}
>
  {@render children()}
</FloatingLayer>
