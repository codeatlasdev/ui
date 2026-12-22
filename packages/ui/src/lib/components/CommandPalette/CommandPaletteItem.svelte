<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { IconComponent } from '../../types.js';
  import type { CommandResult } from './CommandPalette.svelte';
  import DropdownMenuShortcut from '../DropdownMenu/DropdownMenuShortcut.svelte';

  /** One option of `CommandPalette`, for a command, a route of the modules or a server result. */
  interface Props {
    item: {
      label: string;
      icon?: IconComponent;
      description?: string;
      shortcut?: string;
      /** A command's `'danger'`; a route's `tone` is the colour of its icon and does not apply here. */
      tone?: string;
    };
    /** Replaces the body: only for a server result, so `item` is one. */
    custom?: Snippet<[CommandResult, { active: boolean }]>;
    /** Where the row comes from, while filtering. */
    module?: string;
    active: boolean;
    onclick: () => void;
    onmousemove: () => void;
  }

  let { item, custom, module, active, onclick, onmousemove }: Props = $props();
  const Icon = $derived(item.icon);
</script>

<button
  role="option"
  aria-selected={active}
  class={['ca-cmd-item', active && 'ca-cmd-item--active', item.tone === 'danger' && 'ca-cmd-item--danger']}
  data-highlighted={active ? '' : undefined}
  {onclick}
  {onmousemove}
>
  {#if custom}
    {@render custom(item as CommandResult, { active })}
  {:else}
    {#if Icon}<Icon size={14} class="ca-cmd-item__icon" />{/if}
    <span class="ca-cmd-item__label">{item.label}</span>
    {#if item.description}<span class="ca-cmd-item__description">{item.description}</span>{/if}
    {#if module}<span class="ca-cmd-item__module">{module}</span>{/if}
    {#if item.shortcut}<DropdownMenuShortcut keys={item.shortcut} class="ca-cmd-item__shortcut" />{/if}
  {/if}
</button>
