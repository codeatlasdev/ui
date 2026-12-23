<script lang="ts">
  import DropdownMenu from '../DropdownMenu/DropdownMenu.svelte';
  import DropdownMenuCheckboxItem from '../DropdownMenu/DropdownMenuCheckboxItem.svelte';
  import DropdownMenuItem from '../DropdownMenu/DropdownMenuItem.svelte';
  import DropdownMenuSeparator from '../DropdownMenu/DropdownMenuSeparator.svelte';
  import DropdownMenuSub from '../DropdownMenu/DropdownMenuSub.svelte';
  import DropdownMenuSubTrigger from '../DropdownMenu/DropdownMenuSubTrigger.svelte';
  import type { Menu, MenuEntry } from './menu.svelte.js';

  interface Props {
    /** The store from `createMenu()`. */
    menu: Menu;
    /** Class on the menu surface. */
    class?: string;
  }

  let { menu, class: className = '' }: Props = $props();

  // A menu opened at a point or under a button goes stale when that spot moves: resizing or leaving the window
  // closes it, and so does a scroll of what holds the spot. A log that follows its tail elsewhere on the page, or
  // a long menu that scrolls, moves nothing (#2681).
  $effect(() => {
    if (!menu.isOpen) return;
    const close = () => menu.close();
    const at = menu.point;
    const spot = at ? document.elementsFromPoint(at.x, at.y).find((el) => !el.closest('[role="menu"]')) : menu.anchor;
    // Read now: a list that renders its rows as it scrolls may have dropped the row by the time the event arrives.
    const holders = new Set<EventTarget>([document]);
    for (let el: Element | null | undefined = spot; el; el = el.parentElement) holders.add(el);
    const scroll = (e: Event) => e.target && holders.has(e.target) && menu.close();
    window.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', close);
    window.addEventListener('blur', close);
    return () => {
      window.removeEventListener('scroll', scroll, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('blur', close);
    };
  });
</script>

{#snippet entries(list: readonly MenuEntry[])}
  <!-- One icon column for the whole level when any row has an icon, so labels line up. -->
  {@const anyIcon = list.some((e) => !('sep' in e) && e.icon)}
  {#each list as entry, i (i)}
    {#if 'sep' in entry}
      <DropdownMenuSeparator />
    {:else}
      {#snippet glyph()}{#if entry.icon}{@const Icon = entry.icon}<Icon size={14} />{/if}{/snippet}
      {#if entry.children?.length}
        <DropdownMenuSub disabled={entry.disabled}>
          {#snippet trigger()}
            <DropdownMenuSubTrigger icon={anyIcon ? glyph : undefined}>{entry.label}</DropdownMenuSubTrigger>
          {/snippet}
          {@render entries(entry.children)}
        </DropdownMenuSub>
      {:else if entry.checked !== undefined}
        <DropdownMenuCheckboxItem
          checked={entry.checked}
          disabled={entry.disabled}
          shortcut={entry.shortcut}
          onCheckedChange={(next) => entry.onselect?.(next)}
        >
          {entry.label}
        </DropdownMenuCheckboxItem>
      {:else}
        <DropdownMenuItem
          variant={entry.variant}
          disabled={entry.disabled}
          shortcut={entry.shortcut}
          icon={anyIcon ? glyph : undefined}
          onclick={() => entry.onselect?.()}
        >
          {entry.label}
        </DropdownMenuItem>
      {/if}
    {/if}
  {/each}
{/snippet}

<!-- The menu of an imperative `createMenu()` store: one host, any number of targets. -->
<DropdownMenu
  open={menu.isOpen}
  onOpenChange={(open) => !open && menu.close()}
  anchor={menu.point}
  anchorTo={menu.anchor}
  class={className}
>
  {@render entries(menu.items)}
</DropdownMenu>
