<script lang="ts">
  import type { Snippet } from 'svelte';
  import { devWarn } from '../../utils/dev-warn.js';
  import { ROW_CONTROL } from '../../primitives/selectors.js';
  import type { HTMLAttributes } from 'svelte/elements';

  interface Props extends Omit<HTMLAttributes<HTMLTableRowElement>, 'children' | 'onclick' | 'onkeydown'> {
    children?: Snippet;
    /** Marks the row `aria-selected` and paints the selected tint (pinned cells stay opaque). */
    selected?: boolean;
    /**
     * Makes the row interactive: reachable by Tab, activates on click, Enter and Space, with an inset
     * focus ring. Events from inline controls (checkbox, button, link, menu, input) never activate it.
     */
    onactivate?: (event: MouseEvent | KeyboardEvent) => void;
    /**
     * The record the row opens: a click on any cell follows the link to it. Put that link in the row (`UserCell href`, or
     * an `<a>` with the same `href`): it is what the keyboard, a screen reader and "open in a new tab" use.
     */
    href?: string;
  }
  let { children, selected = undefined, onactivate, href, class: className = '', ...rest }: Props = $props();

  /** True when the event came from a control inside the row, which owns it. */
  function fromControl(e: Event, row: HTMLElement): boolean {
    const hit = (e.target as Element | null)?.closest(ROW_CONTROL);
    return !!hit && row.contains(hit);
  }

  function onclick(e: MouseEvent) {
    const row = e.currentTarget as HTMLElement;
    if (fromControl(e, row)) return;
    if (onactivate) return onactivate(e);
    // Selecting text in a cell is not opening it.
    if (getSelection()?.toString()) return;
    const link = [...row.querySelectorAll<HTMLAnchorElement>('a[href]')].find((a) => a.getAttribute('href') === href);
    if (!link) devWarn('table-row-href', `<TableRow href="${href}"> has no link to it inside: a keyboard cannot open the row. Use <UserCell href> or an <a> with the same href.`);
    // The same click on the link, with its keys: Cmd or Ctrl still opens a new tab.
    else link.dispatchEvent(new MouseEvent('click', e));
  }
  function onkeydown(e: KeyboardEvent) {
    if (!onactivate || e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onactivate(e);
    }
  }
</script>

<!-- A row with `onactivate` is a keyboard-operable control (tabindex, Enter/Space); a plain row stays inert markup. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events -->
<tr
  {...rest}
  data-row
  class={[className, { 'ca-table-row--interactive': !!onactivate }]}
  aria-selected={selected === undefined ? undefined : selected}
  tabindex={onactivate ? 0 : undefined}
  onclick={onactivate || href ? onclick : undefined}
  onkeydown={onactivate ? onkeydown : undefined}
>
  {@render children?.()}
</tr>
