<!-- The sheet a long press on a card opens: the row's actions as full-width buttons. Internal to DataTable. -->
<script lang="ts">
  import Button from '../Button/Button.svelte';
  import Drawer from '../Drawer/Drawer.svelte';
  import type { DataTableRowAction } from './table-hook.svelte.js';

  interface Props {
    open: boolean;
    title: string;
    actions: DataTableRowAction[];
    onrun: (action: DataTableRowAction) => void;
  }

  let { open = $bindable(), title, actions, onrun }: Props = $props();
</script>

<Drawer bind:open side="bottom" {title}>
  <ul class="ca-datatable__sheet">
    {#each actions as action (action.label)}
      {@const Icon = action.icon}
      <li>
        <Button
          variant="ghost"
          tone={action.destructive ? 'danger' : 'brand'}
          fullWidth
          align="start"
          onclick={() => { open = false; onrun(action); }}
        >
          {#snippet leading()}{#if Icon}<Icon size={16} />{/if}{/snippet}
          {action.label}
        </Button>
      </li>
    {/each}
  </ul>
</Drawer>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-datatable__sheet { display: flex; flex-direction: column; gap: var(--ca-space-1); margin: 0; padding: 0; list-style: none; }
}
</style>
