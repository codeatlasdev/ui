<script lang="ts">
  import type { Snippet } from 'svelte';
  import { getContext } from 'svelte';
  import { Check } from '@lucide/svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import './dropdown-item.css';
  import DropdownMenuRow from './DropdownMenuRow.svelte';
  import DropdownMenuShortcut from './DropdownMenuShortcut.svelte';
  import { MENU_CONTEXT, type MenuContext } from './menu-context.js';

  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'onclick' | 'role' | 'tabindex'> {
    class?: string;
    /** Whether the item is checked. Bindable. */
    checked?: boolean;
    /** Called with the new state when the user toggles the item. */
    onCheckedChange?: (checked: boolean) => void;
    disabled?: boolean;
    /** Close the menu after toggling. Default false: the menu stays open so several options can be set (APG). */
    closeOnSelect?: boolean;
    /** Shortcut hint at the row's end (see `DropdownMenuItem`). */
    shortcut?: string;
    children?: Snippet;
  }

  let {
    class: className = '',
    checked = $bindable(false),
    onCheckedChange,
    disabled = false,
    closeOnSelect = false,
    shortcut,
    children,
    ...rest
  }: Props = $props();

  const menu = getContext<MenuContext | undefined>(MENU_CONTEXT);

  function select() {
    checked = !checked;
    onCheckedChange?.(checked);
    if (closeOnSelect) menu?.close();
  }
</script>

<DropdownMenuRow
  {...rest}
  role="menuitemcheckbox"
  class="ca-dropdown-item ca-dropdown-item--default ca-dropdown-item--selectable {className}"
  {checked}
  {disabled}
  onselect={select}
>
  <span class="ca-dropdown-item__indicator" aria-hidden="true">{#if checked}<Check size={14} />{/if}</span>
  {@render children?.()}
  {#if shortcut}<DropdownMenuShortcut keys={shortcut} />{/if}
</DropdownMenuRow>
