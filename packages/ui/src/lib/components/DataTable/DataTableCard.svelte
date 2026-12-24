<script lang="ts" generics="TData extends RowData">
  import { FlexRender, type Row, type RowData } from '@tanstack/svelte-table';
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { dataTable } from '../../i18n/groups/dataTable.js';
  import { routed } from '../../utils/route-link.js';
  import DataTableRowActions from './DataTableRowActions.svelte';
  import { columnLabel, endClass, layoutCard } from './table-cards.js';
  import type { CaTableFeatures, DataTableRowAction } from './table-hook.svelte.js';
  const t = useMessages(dataTable);

  /** Pointer held this long (touch or pen) opens the action sheet. */
  const LONG_PRESS_MS = 500;
  /** Movement that turns a press into a scroll or a drag. */
  const SLOP = 10;

  interface Props {
    row: Row<CaTableFeatures, TData>;
    /** Row attributes shared with a table row: tab stop, label, click, keys, intent. */
    rowProps: HTMLAttributes<HTMLElement>;
    actions: DataTableRowAction[];
    actionsLabel: string;
    onrun: (action: DataTableRowAction) => void;
    /** Long press (or the context menu key) on the card. */
    onsheet: () => void;
    /** The selection checkbox of the card. */
    select?: Snippet<[Row<CaTableFeatures, TData>]>;
    metaLimit?: number;
    /** `rowHref`: the card's title is its link. */
    href?: string;
  }

  let { row, rowProps, actions, actionsLabel, onrun, onsheet, select, metaLimit, href }: Props = $props();

  const cells = $derived(
    row.getVisibleCells().map((cell) => ({ cell, id: cell.column.id, mobile: cell.column.columnDef.meta?.mobile }))
  );
  const layout = $derived(layoutCard(cells, metaLimit));

  /** Long press → action sheet; the click that ends the press is swallowed so it does not open the row. */
  function press(node: HTMLElement) {
    if (!actions.length) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let x = 0;
    let y = 0;
    let fired = false;
    const stop = () => { clearTimeout(timer); timer = undefined; };
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' || (e.target as Element | null)?.closest('a, button, input, select, textarea, label, summary, [role=button], [role=switch]')) return;
      fired = false;
      x = e.clientX; y = e.clientY;
      stop();
      timer = setTimeout(() => { fired = true; onsheet(); }, LONG_PRESS_MS);
    };
    const move = (e: PointerEvent) => { if (timer && Math.hypot(e.clientX - x, e.clientY - y) > SLOP) stop(); };
    const click = (e: MouseEvent) => { if (fired) { fired = false; e.stopPropagation(); e.preventDefault(); } };
    const menu = (e: Event) => { e.preventDefault(); stop(); onsheet(); };
    node.addEventListener('pointerdown', down);
    node.addEventListener('pointermove', move);
    node.addEventListener('pointerup', stop);
    node.addEventListener('pointercancel', stop);
    node.addEventListener('click', click, true);
    node.addEventListener('contextmenu', menu);
    return () => {
      stop();
      node.removeEventListener('pointerdown', down);
      node.removeEventListener('pointermove', move);
      node.removeEventListener('pointerup', stop);
      node.removeEventListener('pointercancel', stop);
      node.removeEventListener('click', click, true);
      node.removeEventListener('contextmenu', menu);
    };
  }
</script>

{#snippet field(c: (typeof cells)[number])}
  <div class={['ca-datatable__card-field', c.cell.column.columnDef.meta?.class, endClass(c.cell.column.columnDef.meta)]}>
    <dt>{columnLabel(c.cell.column)}</dt>
    <dd><FlexRender cell={c.cell} /></dd>
  </div>
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<li {...rowProps} class={['ca-datatable__card', rowProps.class ?? '', { 'ca-datatable__card--pressable': actions.length > 0, 'ca-datatable__card--selectable': select }]} data-row {@attach press}>
  {#if select}
    <div class="ca-datatable__card-select" data-no-row-click>{@render select(row)}</div>
  {/if}
  {#if layout.title}
    <div class={['ca-datatable__card-title', layout.title.cell.column.columnDef.meta?.class]}><span class="ca-sr-only">{columnLabel(layout.title.cell.column)}: </span>{#if href}<a class="ca-datatable__row-link" {href} onclick={routed()}><FlexRender cell={layout.title.cell} /></a>{:else}<FlexRender cell={layout.title.cell} />{/if}</div>
  {/if}
  {#if layout.subtitle}
    <div class={['ca-datatable__card-subtitle', layout.subtitle.cell.column.columnDef.meta?.class]}><span class="ca-sr-only">{columnLabel(layout.subtitle.cell.column)}: </span><FlexRender cell={layout.subtitle.cell} /></div>
  {/if}
  {#if layout.meta.length}
    <dl class="ca-datatable__card-meta">
      {#each layout.meta as c (c.id)}{@render field(c)}{/each}
    </dl>
  {/if}
  {#if layout.more.length}
    <details class="ca-datatable__card-more">
      <summary>{t().dataTable.moreFields(layout.more.length)}</summary>
      <dl class="ca-datatable__card-meta">
        {#each layout.more as c (c.id)}{@render field(c)}{/each}
      </dl>
    </details>
  {/if}
  {#if actions.length}
    <div class="ca-datatable__card-actions" data-no-row-click>
      <DataTableRowActions {actions} label={actionsLabel} reveal="always" {onrun} />
    </div>
  {/if}
</li>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-datatable__card {
      display: flex;
      flex-direction: column;
      gap: var(--ca-datatable-card-gap, var(--ca-space-1-5));
      padding: var(--ca-datatable-card-p, var(--ca-space-3));
      border-bottom: var(--ca-border-width) solid var(--ca-outline-subtle);
    }
    .ca-datatable__card :global(.ca-datatable__row-link) { color: inherit; }
    .ca-datatable__card--pressable { -webkit-touch-callout: none; user-select: none; }
    .ca-datatable__card.ca-datatable__row--clickable { cursor: pointer; }
    .ca-datatable__card.ca-datatable__row--clickable:hover { background: var(--ca-action-hover); }
    .ca-datatable__card:last-child { border-bottom: none; }
    .ca-datatable__card-title { font-weight: var(--ca-datatable-card-title-weight, var(--ca-font-weight-semibold)); color: var(--ca-text-primary); min-width: 0; overflow-wrap: anywhere; font-size: var(--ca-datatable-card-title-size, inherit); }
    .ca-datatable__card-subtitle { color: var(--ca-text-secondary); font-size: var(--ca-font-size-body2); min-width: 0; overflow-wrap: anywhere; }
    .ca-datatable__card-meta {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--ca-space-24)), 1fr));
      gap: var(--ca-space-2) var(--ca-space-3);
      margin: 0;
    }
    .ca-datatable__card-field { min-width: 0; }
    .ca-datatable__card-field dt { font-size: var(--ca-datatable-card-label-size, var(--ca-font-size-caption)); color: var(--ca-text-hint); }
    .ca-datatable__card-field dd { margin: 0; min-width: 0; overflow-wrap: anywhere; color: var(--ca-text-primary); font-size: var(--ca-datatable-card-value-size, var(--ca-font-size-body2)); }
    .ca-datatable__card-more summary {
      display: flex;
      align-items: center;
      min-height: var(--ca-touch-target);
      cursor: pointer;
      color: var(--ca-text-secondary);
      font-size: var(--ca-font-size-body2);
    }
    .ca-datatable__card-actions { display: flex; justify-content: flex-end; }
}
</style>
