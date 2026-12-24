<script lang="ts">
  import type { Snippet } from 'svelte';
  import { getContext } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import './dropdown-item.css';
  import DropdownMenuRow from './DropdownMenuRow.svelte';
  import DropdownMenuShortcut from './DropdownMenuShortcut.svelte';
  import { MENU_CONTEXT, type MenuContext } from './menu-context.js';
  import { routed } from '../../utils/route-link.js';
  import { linkUrl } from '../../utils/safe-url.js';

  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'onclick' | 'role' | 'tabindex'> {
    class?: string;
    onclick?: () => void;
    disabled?: boolean;
    /** Makes the entry a real link (`<a role="menuitem">`): Cmd and middle click open a tab, the address can be copied. */
    href?: string;
    /** Link target. `_blank` also sets `rel="noopener noreferrer"`. */
    target?: string;
    rel?: string;
    variant?: 'default' | 'destructive';
    /** Leading icon in a fixed box (`aria-hidden`, so the label stays the accessible name). */
    icon?: Snippet;
    /**
     * The icon is a brand mark (fixed colors, not a `currentColor` glyph): it is never recolored
     * by the highlighted, disabled or destructive state. Pair with `SchemeAsset` for light/dark variants.
     */
    brandIcon?: boolean;
    /**
     * Shortcut hint at the row's end, as a platform-neutral spec: `Mod+K`, `Mod+Shift+P`, `Alt+Enter`, `Delete`.
     * `Mod` shows ⌘ on Apple platforms and Ctrl elsewhere. It is a hint only: the app binds the key.
     */
    shortcut?: string;
    children?: Snippet;
  }

  let {
    class: className = '',
    onclick,
    disabled = false,
    href,
    target,
    rel,
    variant = 'default',
    icon,
    brandIcon = false,
    shortcut,
    children,
    ...rest
  }: Props = $props();

  const menu = getContext<MenuContext | undefined>(MENU_CONTEXT);

  function select(event: MouseEvent) {
    // A link goes to the app's router after the caller's own handler (`setRouter`).
    if (href !== undefined) routed(onclick)(event);
    else onclick?.();
    menu?.close();
  }
</script>

<DropdownMenuRow
  {...rest}
  role="menuitem"
  class="ca-dropdown-item ca-dropdown-item--{variant} {className}"
  {disabled}
  link={href === undefined ? undefined : { href: linkUrl(href), target, rel: rel ?? (target === '_blank' ? 'noopener noreferrer' : undefined) }}
  onselect={select}
>
  {#if icon}
    <span class="ca-dropdown-item__icon" data-brand={brandIcon ? '' : undefined} aria-hidden="true">{@render icon()}</span>
  {/if}
  {@render children?.()}
  {#if shortcut}<DropdownMenuShortcut keys={shortcut} />{/if}
</DropdownMenuRow>
