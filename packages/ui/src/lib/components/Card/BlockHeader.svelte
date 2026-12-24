<script lang="ts">
  /**
   * Internal: the header of a titled block, one look for `Card` and `Section` (#2484): title (with an icon and a
   * count), a muted line under it, actions at the end. The actions drop under the text before it is squeezed.
   */
  import type { Snippet } from 'svelte';
  import { useLocale } from '../../i18n/state.svelte.js';
  import type { IconSource } from '../../types.js';
  import { formatNumber } from '../../utils/format.js';
  import IconSlot from '../IconSlot.svelte';

  interface Props {
    /** The owner's block class: `ca-card` or `ca-section`. */
    block: 'ca-card' | 'ca-section';
    /** `h2`-`h6`, `p`, or `span` inside a button. */
    tag: string;
    id: string;
    title?: string;
    description?: string | Snippet;
    icon?: IconSource;
    count?: number;
    actions?: Snippet;
  }

  let { block, tag, id, title, description, icon, count, actions }: Props = $props();
  const locale = useLocale();
  // Written out: the parts contract reads class names from the source.
  const part = $derived(
    block === 'ca-card'
      ? { header: 'ca-card__header', heading: 'ca-card__heading', title: 'ca-card__title', description: 'ca-card__description', actions: 'ca-card__header-actions' }
      : { header: 'ca-section__header', heading: 'ca-section__heading', title: 'ca-section__title', description: 'ca-section__description', actions: 'ca-section__header-actions' }
  );
  // A button holds phrasing content only.
  const box = $derived(tag === 'span' ? 'span' : 'div');
</script>

{#snippet name()}
  <svelte:element this={tag} id="{id}-title" class={part.title}>
    {#if icon}<span class="ca-x-block-icon" aria-hidden="true"><IconSlot {icon} size={18} stroke-width={1.75} /></span>{/if}
    {title}
    {#if count !== undefined}<span class="ca-x-block-count">{formatNumber(count, locale())}</span>{/if}
  </svelte:element>
{/snippet}

<svelte:element this={box} class={part.header}>
  {#if description}
    <svelte:element this={box} class={part.heading}>
      {#if title}{@render name()}{/if}
      <svelte:element this={tag === 'span' ? 'span' : 'p'} id="{id}-desc" class={part.description}>
        {#if typeof description === 'string'}{description}{:else}{@render description()}{/if}
      </svelte:element>
    </svelte:element>
  {:else if title}
    {@render name()}
  {/if}
  {#if actions}
    <svelte:element this={box} class={part.actions}>{@render actions()}</svelte:element>
  {/if}
</svelte:element>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* A header whose title and actions do not fit one line wraps: the actions drop under the title, which is never
       squeezed or cut under a larger text size (#1657). */
    :global(:is(.ca-card__header, .ca-section__header)) {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0 var(--ca-space-3);
    }
    :global(:is(.ca-card__title, .ca-section__title)) {
      display: block;
      min-width: 0;
      overflow-wrap: anywhere;
      margin: 0 0 var(--ca-space-4);
      font-family: var(--ca-font-display);
      font-size: var(--ca-font-size-body1);
      font-weight: var(--ca-font-weight-heading);
      letter-spacing: var(--ca-heading-tracking);
      text-transform: var(--ca-heading-case);
      color: var(--ca-text-primary);
      line-height: var(--ca-line-height-tight);
    }
    :global(.ca-section__title) { font-size: var(--ca-section-title-size, var(--ca-font-size-body1)); margin-bottom: var(--ca-section-header-gap, var(--ca-space-4)); }
    .ca-x-block-icon { display: inline-flex; vertical-align: middle; margin-inline-end: var(--ca-space-2); color: var(--ca-text-secondary); }
    .ca-x-block-count { margin-inline-start: var(--ca-space-1-5); font-weight: var(--ca-font-weight-regular); font-variant-numeric: tabular-nums; color: var(--ca-text-secondary); }

    /* With a description the title and it are one column, the actions beside them while it keeps its floor. */
    :global(:is(.ca-card__heading, .ca-section__heading)) {
      display: block;
      flex: 1 1 var(--ca-block-title-min, 12rem);
      min-width: 0;
      margin-bottom: var(--ca-space-4);
    }
    :global(.ca-section__heading) { margin-bottom: var(--ca-section-header-gap, var(--ca-space-4)); }
    :global(:is(.ca-card__heading, .ca-section__heading) > :is(.ca-card__title, .ca-section__title)) { margin-bottom: var(--ca-space-1); }
    :global(:is(.ca-card__description, .ca-section__description)) {
      display: block;
      margin: 0;
      font-size: var(--ca-font-size-body2);
      line-height: var(--ca-line-height-snug);
      color: var(--ca-text-secondary);
      overflow-wrap: anywhere;
    }
    :global(:is(.ca-card__header-actions, .ca-section__header-actions)) {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ca-space-2);
      flex-shrink: 0;
      max-width: 100%;
      margin-inline-start: auto;
      margin-bottom: var(--ca-space-4);
    }
    :global(.ca-section__header-actions) { margin-bottom: var(--ca-section-header-gap, var(--ca-space-4)); }
}
</style>
