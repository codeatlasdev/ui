<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import type { Snippet } from 'svelte';
  import { ChevronDown } from '@lucide/svelte';
  import '../bare-button.css';
  import { devWarn } from '../../utils/dev-warn.js';
  import { untrack } from 'svelte';

  /** Other attributes go to the root `<section>`. */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'children' | 'class'> {
    /** Title of the section. Names the list. Leave it out in a card that already has the title, with `aria-label` or `aria-labelledby`. */
    label?: string;
    /** Number shown after the title (tabular numerals). */
    count?: number;
    /** `compact` is a 32px row, `comfortable` 36px. Set `--ca-property-row-height` to tune either. */
    density?: 'compact' | 'comfortable';
    /** The header toggles the rows (`aria-expanded`). */
    collapsible?: boolean;
    /** Bindable. Whether the rows show; only when `collapsible`. */
    open?: boolean;
    /** Heading level of the title. */
    level?: 2 | 3 | 4 | 5 | 6;
    /** An icon button or link at the right of the header. */
    actions?: Snippet;
    /** `PropertyRow`s. */
    children: Snippet;
    class?: string;
  }

  let {
    label,
    count,
    density = 'comfortable',
    collapsible = false,
    open = $bindable(true),
    level = 3,
    actions,
    children,
    class: className = '',
    'aria-labelledby': labelledby,
    ...rest
  }: Props = $props();
  const header = $derived(label !== undefined || count !== undefined || !!actions);
  if (untrack(() => !label && !rest['aria-label'] && !labelledby))
    devWarn('property-list-name', '<PropertyList> has no name: pass `label`, or `aria-label` / `aria-labelledby`.');

  const uid = $props.id();
  // Without a label there is no toggle, so nothing may stay hidden.
  const shown = $derived(!collapsible || open || label === undefined);
</script>

<section {...rest} class="ca-property-list {className}" data-density={density} aria-labelledby={labelledby ?? (label !== undefined ? `${uid}-title` : undefined)}>
  {#if header}
  <header class="ca-property-list__header">
    {#if label !== undefined}
    <svelte:element this={`h${level}`} class="ca-property-list__title" id="{uid}-title">
      {#if collapsible}
        <button
          type="button"
          class="ca-property-list__toggle ca-x-bare-button"
          aria-expanded={open}
          aria-controls="{uid}-rows"
          onclick={() => (open = !open)}
        >
          <ChevronDown size={14} aria-hidden="true" />
          <span class="ca-property-list__text">{label}</span>
        </button>
      {:else}
        <span class="ca-property-list__text">{label}</span>
      {/if}
    </svelte:element>
    {/if}
    {#if count !== undefined}<span class="ca-property-list__count">{count}</span>{/if}
    {#if actions}<div class="ca-property-list__actions">{@render actions()}</div>{/if}
  </header>
  {/if}
  <dl class="ca-property-list__rows" id="{uid}-rows" hidden={!shown}>{@render children()}</dl>
</section>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  .ca-property-list { min-width: 0; }
  .ca-property-list[data-density='compact'] { --ca-property-row-height: var(--ca-space-8); }

  .ca-property-list__header {
    display: flex;
    align-items: center;
    gap: var(--ca-space-2);
    min-height: var(--ca-space-8);
    flex-wrap: wrap;
    padding-inline: var(--ca-space-3);
  }
  .ca-property-list__title {
    flex: 0 1 auto;
    min-width: 0;
    margin: 0;
    font-size: var(--ca-font-size-caption);
    font-weight: var(--ca-font-weight-semibold);
    color: var(--ca-text-primary);
  }
  .ca-property-list__text { overflow-wrap: anywhere; }
  .ca-property-list__toggle {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    gap: var(--ca-space-1);
    max-width: 100%;
    min-height: var(--ca-space-8);
    border-radius: var(--ca-radius-sm);
    --ca-focus-offset: 2px;
  }
  .ca-property-list__toggle :global(svg) { flex: none; color: var(--ca-text-secondary); }
  .ca-property-list__toggle[aria-expanded='false'] :global(svg) { rotate: -90deg; }
  .ca-property-list__count {
    font-size: var(--ca-font-size-caption);
    font-variant-numeric: tabular-nums;
    color: var(--ca-text-secondary);
  }
  .ca-property-list__actions { margin-inline-start: auto; display: flex; align-items: center; }
  .ca-property-list__rows { margin: 0; padding: 0; }
  .ca-property-list__rows[hidden] { display: none; }

  @media (pointer: coarse) {
    .ca-property-list__toggle { min-height: var(--ca-touch-target); }
  }
  @media (prefers-reduced-motion: no-preference) {
    .ca-property-list__toggle :global(svg) { transition: rotate var(--ca-duration-fast) var(--ca-ease-standard); }
  }
}
</style>
