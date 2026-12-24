<script lang="ts">
  import { chain } from '../../utils/chain.js';
  import type { HTMLAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { pagination } from '../../i18n/groups/pagination.js';
  import { ChevronLeft, ChevronRight } from '@lucide/svelte';
  import { clamp } from '../../utils/math.js';
  import { pageItems } from './page-items.js';
  const t = useMessages(pagination);

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
    count: number;
    perPage?: number;
    page?: number;
    siblingCount?: number;
    onPageChange?: (page: number) => void;
    class?: string;
  }

  let {
    count,
    perPage = 10,
    page = $bindable(1),
    siblingCount = 1,
    onPageChange,
    class: className = '',
    ...rest
  }: Props = $props();

  const totalPages = $derived(count === 0 ? 1 : Math.ceil(count / perPage));
  const pages = $derived(pageItems(page, totalPages, siblingCount));

  function go(next: number) {
    const clamped = clamp(next, 1, totalPages);
    if (clamped === page) return;
    page = clamped;
    onPageChange?.(clamped);
  }

  // Arrow keys, Home and End walk prev / pages / next, wrapping at the ends.
  function onkeydown(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (!(e.target instanceof HTMLElement) || !(e.currentTarget instanceof HTMLElement)) return;
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl';
    const next = rtl ? 'ArrowLeft' : 'ArrowRight';
    const prev = rtl ? 'ArrowRight' : 'ArrowLeft';
    if (![next, prev, 'Home', 'End'].includes(e.key)) return;
    const items = Array.from(
      e.currentTarget.querySelectorAll<HTMLButtonElement>('.ca-pagination__nav, .ca-pagination__page')
    ).filter((el) => !el.disabled);
    const i = items.indexOf(e.target as HTMLButtonElement);
    if (i < 0) return;
    const target =
      e.key === 'Home'
        ? items[0]
        : e.key === 'End'
          ? items[items.length - 1]
          : e.key === next
            ? items[(i + 1) % items.length]
            : items[(i - 1 + items.length) % items.length];
    e.preventDefault();
    target.focus();
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<!-- Keydown only coordinates focus between the real <button> children. -->
<div {...rest} class="ca-pagination {className}" style:--ca-pagination-slots={pages.length + 2} data-orientation="horizontal" onkeydown={chain(rest.onkeydown, onkeydown)}>
  <button
    type="button"
    class="ca-pagination__nav"
    data-ca-blur="ultra-thin"
    data-pagination-prev=""
    aria-label={t().pagination.previous}
    disabled={page <= 1}
    onclick={() => go(page - 1)}
  >
    <ChevronLeft size={16} />
  </button>

  {#each pages as p (p.type === 'page' ? p.value : p.key)}
    {#if p.type === 'ellipsis'}
      <span class="ca-pagination__ellipsis" aria-hidden="true">…</span>
    {:else}
      <button
        type="button"
        class="ca-pagination__page"
        data-ca-blur="ultra-thin"
        data-pagination-page=""
        data-value={p.value}
        data-selected={p.value === page ? '' : undefined}
        aria-label={t().pagination.page(p.value)}
        aria-current={p.value === page ? 'page' : undefined}
        onclick={() => go(p.value)}
      >
        {p.value}
      </button>
    {/if}
  {/each}

  <button
    type="button"
    class="ca-pagination__nav"
    data-ca-blur="ultra-thin"
    data-pagination-next=""
    aria-label={t().pagination.next}
    disabled={page >= totalPages}
    onclick={() => go(page + 1)}
  >
    <ChevronRight size={16} />
  </button>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    :global(.ca-pagination) {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ca-space-1);
      max-width: 100%;
      /* One row on a phone: a slot narrows to its share of the row, down to three digits, before the row breaks. */
      --ca-pagination-slot-min: 3ch;
      --ca-pagination-slot-max: calc((100% - (var(--ca-pagination-slots) - 1) * var(--ca-space-1)) / var(--ca-pagination-slots));
    }

    :global(.ca-pagination__nav),
    :global(.ca-pagination__page),
    .ca-pagination__ellipsis {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: var(--ca-control-height);
      min-width: var(--ca-pagination-slot-min);
      max-width: var(--ca-pagination-slot-max);
      height: var(--ca-control-height);
      padding: 0;
      font-size: var(--ca-font-size-body2);
    }

    :global(.ca-pagination__nav),
    :global(.ca-pagination__page) {
      border-radius: var(--ca-radius-control);
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      background: var(--ca-glass-bg);
      cursor: pointer;
      color: var(--ca-text-primary);
      transition:
        background var(--ca-paint-fast) var(--ca-ease-standard),
        border-color var(--ca-paint-fast) var(--ca-ease-standard);
    }

    /* The 44px touch area of a narrowed slot stops at its neighbour. */
    :global(.ca-pagination__nav)::after,
    :global(.ca-pagination__page)::after {
      max-width: calc(100% + var(--ca-space-1));
    }

    :global(.ca-pagination__nav:hover),
    :global(.ca-pagination__page:hover) {
      background: var(--ca-action-hover);
      border-color: var(--ca-outline-default);
    }

    :global(.ca-pagination__page[aria-current="page"]) {
      background: var(--ca-brand-fill);
      border-color: var(--ca-brand-fill);
      color: var(--ca-brand-contrast);
      font-weight: var(--ca-font-weight-semibold);
    }

    :global(.ca-pagination__nav[disabled]),
    :global(.ca-pagination__nav:disabled) {
      color: var(--ca-text-disabled);
      background: var(--ca-action-disabled-bg);
      border-color: var(--ca-outline-default);
      pointer-events: none;
    }

    .ca-pagination__ellipsis {
      color: var(--ca-text-hint);
      user-select: none;
    }
}
</style>
