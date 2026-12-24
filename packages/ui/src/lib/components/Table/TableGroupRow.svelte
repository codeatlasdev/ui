<script lang="ts">
  import { safeColor } from '../../utils/safe-color.js';
  import type { HTMLAttributes } from 'svelte/elements';
  import { ChevronDown } from '@lucide/svelte';
  import type { Snippet } from 'svelte';

  /**
   * A group (section) head inside a `SimpleTable` body: it spans every column and sticks to the top while its rows
   * scroll (under the sticky header; in cards mode under `--ca-sticky-top`). Other attributes go to the root `<tr>`.
   */
  interface Props extends Omit<HTMLAttributes<HTMLTableRowElement>, 'class'> {
    /** Number of columns to span (the table's column count). */
    colspan: number;
    /** Renders the label as a toggle button with `aria-expanded`. Without it the row is a static section label. */
    collapsible?: boolean;
    /** Expanded state, bindable. The rows below the group row are the caller's `{#if open}`. Persist it yourself (`bind:open`). */
    open?: boolean;
    /** Group title. */
    label?: Snippet;
    /** Number of rows in the group, after the label (tabular): part of the toggle's name ("Maria 12"). */
    count?: number;
    /** Colour of a rail at the start of the row (a stage or status colour, e.g. `var(--ca-semantic-success)`). */
    accent?: string;
    class?: string;
  }
  let { colspan, collapsible = false, open = $bindable(true), label, count, accent, class: className = '', ...rest }: Props = $props();
</script>

{#snippet text()}
  {@render label?.()}
  {#if count !== undefined}<span class="ca-table-group__count">{count}</span>{/if}
{/snippet}

<tr {...rest} class="ca-table-group {className}" data-accent={accent ? '' : undefined} style:--ca-table-group-accent={safeColor(accent, 'TableGroupRow')}>
  <th scope="rowgroup" {colspan}>
    {#if collapsible}
      <button type="button" class="ca-table-group__toggle" aria-expanded={open} onclick={() => (open = !open)}>
        <ChevronDown size={14} aria-hidden="true" class="ca-table-group__chevron" />
        {@render text()}
      </button>
    {:else}
      <span class="ca-table-group__toggle">{@render text()}</span>
    {/if}
  </th>
</tr>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  /* Sticks under the table's own sticky header (its height, `--ca-table-head-block`, measured by the table), above
     the body cells (pinned ones are z-index 1). The fill is the group row's own opaque surface. The element and
     attribute in the selector (0,4,2 with the scope class) beat the pinned-column rule (0,4,1) on the same cell. */
  tr.ca-table-group > th[scope='rowgroup'] {
    position: sticky;
    top: var(--ca-table-head-block, 0px);
    z-index: 2;
  }
  .ca-table-group__count {
    font-variant-numeric: tabular-nums;
    color: var(--ca-text-hint);
  }

  /* Cards mode: the group is a full-width section head above its cards, not a card. The header row is hidden
     there, so it sticks under the page's fixed chrome (`--ca-sticky-top`). */
  @container (max-width: 599.98px) {
    :global(.ca-table--cards) .ca-table-group {
      position: sticky;
      top: var(--ca-sticky-top, 0px);
      z-index: 2;
      margin-bottom: var(--ca-space-2);
      border-radius: var(--ca-radius-md);
      overflow: clip;
    }
    :global(.ca-table--cards) tr.ca-table-group > th[scope='rowgroup'] {
      display: block;
      position: static;
      border-bottom: none;
    }
  }
}
</style>
