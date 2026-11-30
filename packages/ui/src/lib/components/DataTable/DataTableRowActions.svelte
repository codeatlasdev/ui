<script lang="ts">
  import { Ellipsis } from '@lucide/svelte';
  import Button from '../Button/Button.svelte';
  import IconButton from '../Button/IconButton.svelte';
  import DropdownMenu from '../DropdownMenu/DropdownMenu.svelte';
  import DropdownMenuItem from '../DropdownMenu/DropdownMenuItem.svelte';
  import type { DataTableRowAction } from './table-hook.svelte.js';

  interface Props {
    /** The row's visible actions (`hidden` ones already removed). */
    actions: DataTableRowAction[];
    /** Accessible name of the menu button. */
    label: string;
    /** `hover`: the shortcuts show on row hover and keyboard focus (a table row). `always`: a card. */
    reveal?: 'hover' | 'always';
    onrun: (action: DataTableRowAction) => void;
  }

  let { actions, label, reveal = 'hover', onrun }: Props = $props();

  const shortcuts = $derived(actions.filter((a) => a.primary));
</script>

<div class="ca-datatable__actions" data-reveal={reveal}>
  {#if shortcuts.length}
    <span class="ca-datatable__shortcuts">
      {#each shortcuts as action (action.label)}
        {#if action.icon}
          {@const Icon = action.icon}
          <IconButton
            variant="ghost"
            tone={action.destructive ? 'danger' : 'neutral'}
            size="sm"
            aria-label={action.label}
            title={action.label}
            onclick={() => onrun(action)}
          ><Icon size={16} /></IconButton>
        {:else}
          <Button variant="ghost" tone={action.destructive ? 'danger' : 'brand'} size="sm" onclick={() => onrun(action)}>{action.label}</Button>
        {/if}
      {/each}
    </span>
  {/if}
  <DropdownMenu align="end">
    {#snippet triggerChild(props)}
      <IconButton {...props} variant="ghost" tone="neutral" size="sm" aria-label={label}>
        <Ellipsis size={16} />
      </IconButton>
    {/snippet}
    {#each actions as action (action.label)}
      <DropdownMenuItem variant={action.destructive ? 'destructive' : 'default'} onclick={() => onrun(action)}>
        {#snippet icon()}{#if action.icon}{@const Icon = action.icon}<Icon size={16} />{/if}{/snippet}
        {action.label}
      </DropdownMenuItem>
    {/each}
  </DropdownMenu>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-datatable__actions {
      display: inline-flex;
      align-items: center;
      justify-content: flex-end;
      gap: var(--ca-space-1);
    }
    .ca-datatable__shortcuts {
      display: inline-flex;
      align-items: center;
      gap: var(--ca-space-1);
    }
    /* A table row shows its shortcuts on hover and while focus is inside it; the menu button stays. They are
       never removed (only transparent), so keyboard focus reaches them first and reveals them. */
    .ca-datatable__actions[data-reveal='hover'] .ca-datatable__shortcuts {
      opacity: 0;
      transition: opacity var(--ca-paint-fast) var(--ca-ease-standard);
    }
    :global([data-row]:hover) .ca-datatable__actions[data-reveal='hover'] .ca-datatable__shortcuts,
    :global([data-row]:focus-within) .ca-datatable__actions[data-reveal='hover'] .ca-datatable__shortcuts {
      opacity: 1;
    }
    @media (hover: none) {
      .ca-datatable__actions[data-reveal='hover'] .ca-datatable__shortcuts { opacity: 1; }
    }
    @media (prefers-reduced-motion: reduce) {
      .ca-datatable__actions[data-reveal='hover'] .ca-datatable__shortcuts { transition: none; }
    }
}
</style>
