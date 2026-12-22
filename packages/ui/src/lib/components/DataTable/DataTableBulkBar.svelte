<!-- The bar of a selection: how many rows, what to do with them, and clear. No single root props: internal to DataTable. -->
<script lang="ts">
  import Button from '../Button/Button.svelte';
  import StickyActions from '../StickyActions/StickyActions.svelte';
  import type { DataTableRowAction } from './table-hook.svelte.js';

  interface Props {
    /** "3 selected", in the app's language. */
    label: string;
    clearLabel: string;
    actions: DataTableRowAction[];
    onrun: (action: DataTableRowAction) => void;
    onclear: () => void;
  }

  let { label, clearLabel, actions, onrun, onclear }: Props = $props();

  /** The bar goes away with the selection: focus returns to the checkbox of the page, not to `<body>`. */
  function clear(e: MouseEvent) {
    (e.currentTarget as Element)
      .closest('.ca-datatable')
      ?.querySelector<HTMLInputElement>('.ca-x-select-all input')
      ?.focus();
    onclear();
  }
</script>

<StickyActions class="ca-datatable__bulk" role="group" aria-label={label}>
  <span class="ca-datatable__bulk-count">{label}</span>
  {#each actions as action (action.label)}
    {@const Icon = action.icon}
    <Button variant="outlined" tone={action.destructive ? 'danger' : 'brand'} size="sm" onclick={() => onrun(action)}>
      {#snippet leading()}{#if Icon}<Icon size={16} />{/if}{/snippet}
      {action.label}
    </Button>
  {/each}
  <Button variant="ghost" tone="neutral" size="sm" onclick={clear}>{clearLabel}</Button>
</StickyActions>
