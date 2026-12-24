<script lang="ts" generics="TData extends RowData">
  import { linkUrl } from '../../utils/safe-url.js';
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
  // Two shortcuts or more would squeeze the title: they take the last line, in the markup too (focus order).
  const below = $derived(actions.filter((a) => a.primary && !a.hidden).length > 1);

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

{#snippet buttons()}
  {#if actions.length}
    <div class={['ca-datatable__card-actions', { 'ca-datatable__card-actions--below': below }]} data-no-row-click>
      <DataTableRowActions {actions} label={actionsLabel} reveal="always" {onrun} />
    </div>
  {/if}
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<li {...rowProps} class={['ca-datatable__card', rowProps.class ?? '', { 'ca-datatable__card--pressable': actions.length > 0, 'ca-datatable__card--selectable': select }]} data-row {@attach press}>
  {#if select}
    <div class="ca-datatable__card-select" data-no-row-click>{@render select(row)}</div>
  {/if}
  {#if layout.title}
    <div class={['ca-datatable__card-title', layout.title.cell.column.columnDef.meta?.class]}><span class="ca-sr-only">{columnLabel(layout.title.cell.column)}: </span>{#if href}<a class="ca-datatable__row-link" href={linkUrl(href)} onclick={routed()}><FlexRender cell={layout.title.cell} /></a>{:else}<FlexRender cell={layout.title.cell} />{/if}</div>
  {/if}
  {#if !below}{@render buttons()}{/if}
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
  {#if below}{@render buttons()}{/if}
</li>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* The checkbox, the title and the actions share the first line; everything else sits under the title. */
    .ca-datatable__card {
      display: grid;
      grid-template-columns: [main] minmax(0, 1fr) [end] fit-content(50%);
      align-items: center;
      column-gap: var(--ca-space-3);
      row-gap: var(--ca-datatable-card-gap, var(--ca-space-0-5));
      padding: var(--ca-datatable-card-p, var(--ca-space-2) var(--ca-space-3));
      border-bottom: var(--ca-border-width) solid var(--ca-outline-subtle);
    }
    .ca-datatable__card--selectable { grid-template-columns: [select] auto [main] minmax(0, 1fr) [end] fit-content(50%); }
    .ca-datatable__card > * { grid-column: main / -1; }
    .ca-datatable__card > .ca-datatable__card-select { grid-column: select; grid-row: 1; }
    .ca-datatable__card--pressable > .ca-datatable__card-title { grid-column: main; }
    .ca-datatable__card > .ca-datatable__card-actions { grid-column: end; grid-row: 1; }
    /* One line high, so both centre on the title's first line however far it wraps; the touch areas reach past it. */
    .ca-datatable__card > :is(.ca-datatable__card-select, .ca-datatable__card-actions:not(.ca-datatable__card-actions--below)) { display: flex; align-self: start; align-items: center; block-size: 1lh; }
    .ca-datatable__card > .ca-datatable__card-actions--below { grid-column: main / -1; grid-row: auto; }
    /* A narrow card, or large text (`rem` follows it): the title takes the line and the actions go under it. */
    @container (max-width: 17rem) {
      .ca-datatable__card > .ca-datatable__card-title { grid-column: main / -1; }
      .ca-datatable__card > .ca-datatable__card-actions.ca-datatable__card-actions { grid-column: main / -1; grid-row: auto; block-size: auto; justify-content: flex-end; order: 1; }
    }
    /* Long labels or large text wrap inside the card instead of leaving it. */
    .ca-datatable__card-actions :global(:is(.ca-datatable__actions, .ca-datatable__shortcuts)) { flex-wrap: wrap; justify-content: flex-end; min-width: 0; }
    .ca-datatable__card :global(.ca-datatable__row-link) { color: inherit; }
    .ca-datatable__card--pressable { -webkit-touch-callout: none; user-select: none; }
    .ca-datatable__card.ca-datatable__row--clickable { cursor: pointer; }
    .ca-datatable__card.ca-datatable__row--clickable:hover { background: var(--ca-action-hover); }
    .ca-datatable__card:last-child { border-bottom: none; }
    .ca-datatable__card-title { font-weight: var(--ca-datatable-card-title-weight, var(--ca-font-weight-semibold)); color: var(--ca-text-primary); min-width: 0; overflow-wrap: anywhere; font-size: var(--ca-datatable-card-title-size, inherit); }
    .ca-datatable__card-subtitle { color: var(--ca-text-secondary); font-size: var(--ca-font-size-body2); min-width: 0; overflow-wrap: anywhere; }
    /* A label beside its value: fields share lines and wrap, an end aligned one stands at the end. */
    .ca-datatable__card-meta {
      display: flex;
      flex-wrap: wrap;
      gap: var(--ca-space-1) var(--ca-space-4);
      margin: 0;
    }
    .ca-datatable__card-field { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: var(--ca-space-1-5); min-width: 0; }
    .ca-datatable__card-field.ca-datatable__end { margin-inline-start: auto; justify-content: flex-end; }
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
