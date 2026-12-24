<script lang="ts">
  import { linkUrl } from '../../utils/safe-url.js';
  import { ChevronRight } from '@lucide/svelte';
  import { getContext, type Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { LIST_GROUP } from './context.js';
  import '../bare-button.css';
  import { routed } from '../../utils/route-link.js';

  /**
   * ListItem: one list row (transaction list, inbox row, activity, search result, grouped phone list) with a
   * leading visual, title, description, meta line, trailing value, badge and actions. With `href` or `onclick`
   * the whole row is the target and `actions` and description links stay separate. Put rows in a `ListGroup`. For columns use `RecordList` or `DataTable`; for a setting, `SettingItem`. Other attributes go to the row.
   */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'children' | 'title' | 'onclick' | 'aria-busy'> {
    /** Names the row and its link or button: keep controls out of it. */
    title: string | Snippet;
    description?: string | Snippet;
    /** Short facts on one line; empty ones are left out. */
    meta?: (string | null | undefined)[];
    /** Trailing value (an amount, a count). */
    value?: string;
    /** A line under the value. */
    valueHint?: string;
    /** Colors the value; in a row without one, the description (an expiring proposal). */
    tone?: 'info' | 'success' | 'warning' | 'error';
    /** The row is a link. */
    href?: string;
    /** The row is a button (ignored with `href`). */
    onclick?: (event: MouseEvent) => void;
    /** The row open beside the list: `aria-current` and a fill. */
    current?: boolean;
    /** Trailing chevron. Default: on for a link or button row. */
    chevron?: boolean;
    /** A placeholder as tall as a two line row. */
    skeleton?: boolean;
    /** Icon, avatar or status dot. */
    leading?: Snippet;
    /** A badge after the title. */ badge?: Snippet;
    /** Buttons of this row; on a narrow row they take their own line. */
    actions?: Snippet;
    /** Anything else under the meta line. */
    children?: Snippet;
    class?: string;
  }

  let {
    title,
    description,
    meta,
    value,
    valueHint,
    tone,
    href,
    onclick,
    current = false,
    chevron,
    skeleton = false,
    leading,
    badge,
    actions,
    children,
    class: className = '',
    ...rest
  }: Props = $props();
  const tag = getContext(LIST_GROUP) ? 'li' : 'div';
  const pressable = $derived(!skeleton && (href !== undefined || !!onclick));
  const facts = $derived(meta?.filter((m): m is string => !!m) ?? []);
</script>

{#snippet name()}{#if typeof title === 'string'}{title}{:else}{@render title()}{/if}{/snippet}

<svelte:element
  this={tag}
  {...rest}
  class={['ca-list-item', { 'ca-list-item--press': pressable }, className]}
  data-tone={tone}
  data-current={current ? '' : undefined}
  data-loading={skeleton ? '' : undefined}
  aria-busy={skeleton ? 'true' : undefined}
  aria-current={current && !pressable ? 'true' : undefined}
>
  {#if skeleton}
    <span class="ca-list-item__body" aria-hidden="true">
      <span class="ca-list-item__text"><span class="ca-list-item__bone">&nbsp;</span><span class="ca-list-item__bone">&nbsp;</span></span>
    </span>
  {:else}
    {#if leading}<span class="ca-list-item__leading">{@render leading()}</span>{/if}
    <span class="ca-list-item__body">
      <span class="ca-list-item__text">
        <span class="ca-list-item__title">
          {#if href !== undefined}
            <a class="ca-list-item__target" href={linkUrl(href)} onclick={routed(onclick)} aria-current={current ? 'true' : undefined}>{@render name()}</a>
          {:else if onclick}
            <button type="button" class="ca-list-item__target ca-x-bare-button" {onclick} aria-current={current ? 'true' : undefined}>{@render name()}</button>
          {:else}
            {@render name()}
          {/if}
        </span>
        {#if description}
          <span class="ca-list-item__desc">{#if typeof description === 'string'}{description}{:else}{@render description()}{/if}</span>
        {/if}
        {#if facts.length}
          <span class="ca-list-item__meta">{#each facts as fact, i (i)}<span>{fact}</span>{/each}</span>
        {/if}
        {@render children?.()}
      </span>
      {#if value || valueHint || badge}
        <span class="ca-list-item__end">
          {#if value}<span class="ca-list-item__value">{value}</span>{/if}
          {#if valueHint}<span class="ca-list-item__hint">{valueHint}</span>{/if}
          {@render badge?.()}
        </span>
      {/if}
      {#if actions}<span class="ca-list-item__actions">{@render actions()}</span>{/if}
    </span>
    {#if chevron ?? pressable}<span class="ca-list-item__chevron" aria-hidden="true"><ChevronRight size={16} /></span>{/if}
  {/if}
</svelte:element>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-list-item {
      container-type: inline-size;
      position: relative;
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: var(--ca-space-3);
      min-height: max(var(--ca-list-item-min-height, var(--ca-space-12)), var(--ca-touch-target));
      padding: var(--ca-list-item-py, var(--ca-space-2-5)) var(--ca-list-item-px, var(--ca-space-3));
      margin: 0;
      list-style: none;
    }
    .ca-list-item[data-current] { background: var(--ca-action-selected); }
    .ca-list-item__leading { display: inline-flex; flex: none; }
    /* The end column drops under the text, never over it, when the two do not fit side by side. */
    .ca-list-item__body {
      display: flex;
      flex: 1;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ca-space-1) var(--ca-space-3);
      min-width: 0;
    }
    .ca-list-item__text { display: flex; flex: 1 1 var(--ca-space-24); flex-direction: column; gap: var(--ca-space-0-5); min-width: 0; }
    .ca-list-item__title, .ca-list-item__desc {
      display: -webkit-box;
      overflow: hidden;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      line-clamp: 2;
      overflow-wrap: anywhere;
    }
    .ca-list-item__title { font-size: var(--ca-font-size-body2); font-weight: var(--ca-font-weight-medium); color: var(--ca-text-primary); }
    .ca-list-item__desc, .ca-list-item__meta, .ca-list-item__hint { font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
    .ca-list-item__meta { display: flex; flex-wrap: wrap; column-gap: var(--ca-space-1-5); }
    .ca-list-item__meta > span:not(:first-child)::before { content: '·'; margin-inline-end: var(--ca-space-1-5); }
    .ca-list-item__end { display: flex; flex: none; flex-direction: column; align-items: flex-end; gap: var(--ca-space-0-5); margin-inline-start: auto; }
    .ca-list-item__value { font-size: var(--ca-font-size-body2); font-variant-numeric: tabular-nums; color: var(--ca-text-primary); }
    [data-tone='info'] .ca-list-item__value { color: var(--ca-semantic-info-fg, color-mix(in oklab, var(--ca-semantic-info) 65%, var(--ca-text-primary))); }
    [data-tone='success'] .ca-list-item__value { color: var(--ca-semantic-success-fg, color-mix(in oklab, var(--ca-semantic-success) 65%, var(--ca-text-primary))); }
    [data-tone='warning'] .ca-list-item__value { color: var(--ca-semantic-warning-fg, color-mix(in oklab, var(--ca-semantic-warning) 65%, var(--ca-text-primary))); }
    [data-tone='error'] .ca-list-item__value { color: var(--ca-semantic-error-fg, color-mix(in oklab, var(--ca-semantic-error) 65%, var(--ca-text-primary))); }
    [data-tone='info']:not(:has(.ca-list-item__value)) .ca-list-item__desc { color: var(--ca-semantic-info-fg, color-mix(in oklab, var(--ca-semantic-info) 65%, var(--ca-text-primary))); }
    [data-tone='success']:not(:has(.ca-list-item__value)) .ca-list-item__desc { color: var(--ca-semantic-success-fg, color-mix(in oklab, var(--ca-semantic-success) 65%, var(--ca-text-primary))); }
    [data-tone='warning']:not(:has(.ca-list-item__value)) .ca-list-item__desc { color: var(--ca-semantic-warning-fg, color-mix(in oklab, var(--ca-semantic-warning) 65%, var(--ca-text-primary))); }
    [data-tone='error']:not(:has(.ca-list-item__value)) .ca-list-item__desc { color: var(--ca-semantic-error-fg, color-mix(in oklab, var(--ca-semantic-error) 65%, var(--ca-text-primary))); }
    .ca-list-item__actions { display: flex; flex: none; align-items: center; gap: var(--ca-space-1); margin-inline-start: auto; }
    @container (max-width: 29.99rem) {
      .ca-list-item__actions { flex-basis: 100%; justify-content: flex-end; }
    }
    .ca-list-item__chevron { display: inline-flex; flex: none; color: var(--ca-text-secondary); }
    :global([dir='rtl']) .ca-list-item__chevron { scale: -1 1; }

    /* The title's link or button is stretched over the row; other controls sit above it. */
    .ca-list-item__target { display: inline; padding: 0; color: inherit; font: inherit; text-align: start; text-decoration: none; }
    .ca-list-item__target::after { content: ''; position: absolute; inset: 0; }
    .ca-list-item__target:focus-visible { outline-color: transparent; }
    .ca-list-item__target:focus-visible::after { outline: var(--ca-border-width-focus) solid var(--ca-edge-focus); outline-offset: calc(-1 * var(--ca-border-width-focus)); }
    .ca-list-item__text :global(:is(a, button):not(.ca-list-item__target)),
    .ca-list-item__end :global(:is(a, button)),
    .ca-list-item__actions { position: relative; z-index: 1; }
    .ca-list-item__desc :global(a) { color: inherit; text-decoration: underline; }
    /* The clamp would clip the stretched target. */
    .ca-list-item--press .ca-list-item__title { display: block; overflow: visible; }
    @media (hover: hover) and (pointer: fine) {
      .ca-list-item--press:not([data-current]):hover { background: var(--ca-action-hover); }
    }
    @media (pointer: coarse) {
      .ca-list-item--press:active { background: var(--ca-action-selected); }
    }
    .ca-list-item__bone { width: 60%; border-radius: var(--ca-radius-sm); background: var(--ca-action-hover); }
    .ca-list-item__bone + .ca-list-item__bone { width: 40%; font-size: var(--ca-font-size-caption); }
    @media (forced-colors: active) {
      .ca-list-item[data-current] { outline: 1px solid Highlight; outline-offset: -1px; }
    }
}
</style>
