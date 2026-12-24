<script lang="ts" generics="TData extends RowData, TValue = unknown">
  import { chain } from '../../utils/chain.js';
  import type { HTMLAttributes } from 'svelte/elements';
  import { ArrowUp, ArrowDown, ArrowUpDown } from '@lucide/svelte';
  import type { CaColumn } from './table-hook.svelte.js';
  import type { RowData } from '@tanstack/svelte-table';
  import InfoTip from '../InfoTip/InfoTip.svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { dataTable } from '../../i18n/groups/dataTable.js';
  const t = useMessages(dataTable);

  /** Other attributes go to the root `<span>` or `<button>`. */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'title' | 'class' | 'type'> {
    column: CaColumn<TData, TValue>;
    title: string;
    /** Explains the column, behind an (i) button of its own. Default: the column's `meta.tip`. */
    tip?: string;
    /** A "Learn more" link in the tip. Default: the column's `meta.tipHref`. */
    tipHref?: string;
    class?: string;
  }

  let { column, title, tip, tipHref, class: className = '', ...rest }: Props = $props();

  const about = $derived(tip ?? column.columnDef.meta?.tip);
  const href = $derived(tipHref ?? column.columnDef.meta?.tipHref);

  const sorted = $derived(column.getIsSorted());

  function toggle() {
    column.toggleSorting(sorted === 'asc');
  }
</script>

{#snippet header()}
{#if !column.getCanSort()}
  <span {...rest} class={className}>{title}</span>
{:else}
  <button {...rest} class="ca-col-header {className}" onclick={chain(rest.onclick, toggle)} type="button">
    {title}
    {#if sorted === 'asc'}
      <ArrowUp size={12} stroke-width={2.5} />
    {:else if sorted === 'desc'}
      <ArrowDown size={12} stroke-width={2.5} />
    {:else}
      <ArrowUpDown size={12} stroke-width={1.8} class="ca-col-header__idle" />
    {/if}
  </button>
{/if}
{/snippet}

{#if about}
  <span class="ca-col-header-tip">
    {@render header()}
    <InfoTip
      content={about}
      label={t().dataTable.about(title)}
      link={href ? { href, label: t().dataTable.learnMore } : undefined}
    />
  </span>
{:else}
  {@render header()}
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-col-header-tip { display: inline-flex; align-items: center; gap: var(--ca-space-1); }
    .ca-col-header-tip :global(.ca-info-tip) { width: var(--ca-space-6); height: var(--ca-space-6); }

    .ca-col-header {
      display: inline-flex;
      align-items: center;
      gap: var(--ca-datatable-sort-gap, var(--ca-space-1));
      height: var(--ca-datatable-sort-h, var(--ca-space-7));
      padding: var(--ca-datatable-sort-p, 0 var(--ca-space-1-5));
      margin-left: calc(-1 * var(--ca-space-1-5));
      border: none;
      background: transparent;
      cursor: pointer;
      font-size: var(--ca-datatable-head-font-size, var(--ca-font-size-caption));
      font-weight: var(--ca-datatable-head-font-weight, var(--ca-font-weight-semibold));
      color: var(--ca-datatable-head-color, var(--ca-text-secondary));
      text-transform: var(--ca-datatable-head-case, uppercase);
      letter-spacing: var(--ca-datatable-head-tracking, var(--ca-overline-tracking));
      border-radius: var(--ca-datatable-sort-radius, var(--ca-radius-sm));
      transition: background var(--ca-paint-fast) var(--ca-ease-standard),
                  color var(--ca-paint-fast) var(--ca-ease-standard);
    }

    .ca-col-header:hover {
      background: var(--ca-action-hover);
      color: var(--ca-text-secondary);
    }

    :global(.ca-col-header__idle) {
      opacity: var(--ca-datatable-sort-idle-opacity, 0.4);
    }
}
</style>
