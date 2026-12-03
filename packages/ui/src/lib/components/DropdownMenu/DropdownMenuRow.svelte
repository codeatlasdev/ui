<script lang="ts">
  /**
   * Internal: the row every selectable dropdown item renders (item, checkbox item, radio item): its role,
   * disabled state, highlight that follows focus and pointer, and the click that selects it. Not exported
   * from the package.
   */
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';

  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'onclick' | 'role' | 'tabindex'> {
    role: 'menuitem' | 'menuitemcheckbox' | 'menuitemradio';
    /** The whole class list of the row. */
    class: string;
    disabled: boolean;
    /** `menuitemcheckbox` / `menuitemradio`: sets `aria-checked` and `data-state`. */
    checked?: boolean;
    /** The row was clicked while enabled (Enter and Space click it, see below). */
    onselect: () => void;
    children: Snippet;
  }

  let { role, class: className, disabled, checked, onselect, children, ...rest }: Props = $props();

  let highlighted = $state(false);
</script>

<!-- Enter/Space are handled by the menu's keydown (roving focus), which clicks the focused item. -->
<!-- svelte-ignore a11y_click_events_have_key_events -->
<div
  {...rest}
  {role}
  tabindex="-1"
  class={className}
  aria-checked={checked}
  aria-disabled={disabled ? 'true' : undefined}
  data-state={checked === undefined ? undefined : checked ? 'checked' : 'unchecked'}
  data-disabled={disabled ? '' : undefined}
  data-highlighted={highlighted ? '' : undefined}
  onclick={() => {
    if (!disabled) onselect();
  }}
  onfocus={() => (highlighted = true)}
  onblur={() => (highlighted = false)}
  onpointermove={(e) => {
    if (!disabled && e.currentTarget !== document.activeElement) e.currentTarget.focus({ preventScroll: true });
  }}
>
  {@render children()}
</div>
