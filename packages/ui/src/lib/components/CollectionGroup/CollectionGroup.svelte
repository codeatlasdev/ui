<script lang="ts" generics="T">
  import { linkUrl } from '../../utils/safe-url.js';
  import type { Snippet } from 'svelte';
  import { CircleCheck } from '@lucide/svelte';
  import { collectionGroup } from '../../i18n/groups/collectionGroup.js';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import type { IconSource } from '../../types.js';
  import EmptyState from '../EmptyState/EmptyState.svelte';

  /**
   * CollectionGroup: side-by-side collections (queues, lists, segments) where the empty ones never take a card.
   * A collection with items is drawn by `card`, straight into the parent's grid; every empty one is merged into
   * ONE line ("Nothing pending in: A, B and C") built on `EmptyState size="row"`, spanning the full row, each name
   * leading to its collection. All empty: only the line. None empty: no line.
   *
   *   <div class="grid">
   *     <CollectionGroup items={queues} count={(q) => q.items.length} name={(q) => q.name} href={(q) => `/queues/${q.id}`}>
   *       {#snippet card(q)}<QueueCard {q} />{/snippet}
   *     </CollectionGroup>
   *   </div>
   */
  interface Props {
    /** Every collection, full or empty, in display order. */
    items: readonly T[];
    /** How many entries a collection holds; 0 makes it part of the line. */
    count: (item: T) => number;
    /** Name of a collection, shown in the line. */
    name: (item: T) => string;
    /** One collection that has items. It lands in the parent's grid like any sibling. */
    card: Snippet<[T]>;
    /** Where a name in the line leads: it becomes a link. */
    href?: (item: T) => string | undefined;
    /** Called when a name in the line is chosen: without `href` it becomes a button; with `href` it runs on the click. */
    onselect?: (item: T) => void;
    /** Stable key per collection. Defaults to the item itself. */
    getKey?: (item: T) => string | number;
    /** Text before the names, without the colon. Defaults to the catalog's "Nothing pending in". */
    emptyLabel?: string;
    /** Icon of the line. @default CircleCheck */
    icon?: IconSource;
    class?: string;
  }

  let { items, count, name, card, href, onselect, getKey, emptyLabel, icon = CircleCheck, class: className = '' }: Props = $props();

  const t = useMessages(collectionGroup);
  const locale = useLocale();

  const full = $derived(items.filter((item) => count(item) > 0));
  const empty = $derived(items.filter((item) => count(item) <= 0));
  const label = $derived(emptyLabel ?? t().collectionGroup.emptyIn);
  // `Intl.ListFormat` owns the separators and the "and" of every language; its `element` parts are the names, in order.
  type Segment = { text: string; named: false } | { text: string; named: true; item: T };
  const segments = $derived.by((): Segment[] => {
    let next = 0;
    return new Intl.ListFormat(locale(), { type: 'conjunction', style: 'long' })
      .formatToParts(empty.map(name))
      .map((part) => (part.type === 'element' ? { text: part.value, named: true, item: empty[next++] as T } : { text: part.value, named: false }));
  });

  const keyOf = (item: T): string | number | T => (getKey ? getKey(item) : item);
</script>

{#each full as item (keyOf(item))}
  {@render card(item)}
{/each}

{#if empty.length > 0}
  <EmptyState size="row" {icon} title="{label}:" role="group" aria-label={label} class="ca-collection-group__empty {className}">
    {#snippet children()}
      {#each segments as seg, i (i)}
        {#if seg.named}
          {@const item = seg.item}
          {#if href?.(item)}
            <a class="ca-collection-group__name" href={linkUrl(href(item), 'CollectionGroup')} onclick={() => onselect?.(item)}>{seg.text}</a>
          {:else if onselect}
            <button type="button" class="ca-collection-group__name" onclick={() => onselect(item)}>{seg.text}</button>
          {:else}
            <span class="ca-collection-group__name">{seg.text}</span>
          {/if}
        {:else}{seg.text}{/if}
      {/each}
    {/snippet}
  </EmptyState>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* The line spans the parent's whole grid row, whatever the column count. */
    :global(.ca-collection-group__empty) {
      grid-column: 1 / -1;
    }

    .ca-collection-group__name {
      color: var(--ca-brand-text);
    }

    a.ca-collection-group__name,
    button.ca-collection-group__name {
      text-decoration: underline;
      text-underline-offset: 0.2em;
      border-radius: var(--ca-radius-xs);
    }

    a.ca-collection-group__name:hover,
    button.ca-collection-group__name:hover {
      text-decoration-thickness: var(--ca-border-width-strong);
    }

    button.ca-collection-group__name {
      appearance: none;
      background: none;
      border: 0;
      padding: 0;
      font: inherit;
      cursor: pointer;
    }
}
</style>
