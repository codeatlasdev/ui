<script lang="ts" module>
  import type { Snippet } from 'svelte';
  import type { IconComponent } from '../../types.js';

  export interface TimelineItem {
    label: string;
    description?: string;
    date?: string;
    variant?: 'default' | 'success' | 'error' | 'warning' | 'info';
    /** Leading icon: replaces the dot in the track (decorative; the label carries the meaning). */
    icon?: IconComponent;
    /** Short text badge next to the label: a duration, an outcome. */
    meta?: string;
    /** Detail under the entry. Collapsible by default: the label becomes the button of a disclosure that shows it. */
    children?: Snippet;
    /** Start with the detail expanded. */
    open?: boolean;
    /** `false` always shows the detail, with no button. Wins over the timeline's `collapsible`. */
    collapsible?: boolean;
  }
</script>

<script lang="ts" generics="T extends TimelineItem">
  import type { HTMLOlAttributes } from 'svelte/elements';
  import { ChevronDown } from '@lucide/svelte';
  import { createIds } from '../../primitives/index.js';
  import './timeline.css';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { timeline } from '../../i18n/groups/timeline.js';

  /** Other attributes go to the root `<ol>`. */
  interface Props extends Omit<HTMLOlAttributes, 'class'> {
    items: T[];
    /**
     * The detail of every item, from the item and its index: a timeline built from data (a run log) needs no
     * snippet per item. Collapsible like `children`, which wins for an item that has its own.
     */
    detail?: Snippet<[T, number]>;
    /** `false` always shows every detail, with no disclosure button. Default true. */
    collapsible?: boolean;
    /** Draws the label of every item in place of the string (a badge beside it). In a collapsible entry it is inside the button: no links or controls. */
    label?: Snippet<[T, number]>;
    /** Draws the meta of every item in place of the string pill. */
    meta?: Snippet<[T, number]>;
    /** Show this many entries and a button for the rest. */
    limit?: number;
    /** Every entry is shown. Bindable. */
    expanded?: boolean;
    /** Text of that button; a function gets how many are hidden. Default "Show 12 more". */
    moreLabel?: string | ((hidden: number) => string);
    /** Its text once expanded. Default "Show less". */
    lessLabel?: string;
    class?: string;
  }

  let {
    items, detail, collapsible = true, label, meta, limit, expanded = $bindable(false), moreLabel, lessLabel,
    class: className = '', ...rest
  }: Props = $props();

  const t = useMessages(timeline);
  const hidden = $derived(limit === undefined ? 0 : Math.max(0, items.length - limit));
  const shown = $derived(hidden && !expanded ? items.slice(0, limit) : items);

  const uid = $props.id();
  const ids = createIds(uid);
  // Index -> expanded, only for the entries the user toggled; an untouched entry reads `item.open`.
  let toggled = $state<Record<number, boolean>>({});
  const isOpen = (item: TimelineItem, i: number) => toggled[i] ?? item.open ?? false;
</script>

{#snippet name(item: T, i: number)}
  <span class="ca-timeline__label">{#if label}{@render label(item, i)}{:else}{item.label}{/if}</span>
{/snippet}

<ol {...rest} id={rest.id ?? uid} class="ca-timeline {className}">
  {#each shown as item, i}
    {@const Icon = item.icon}
    {@const unfolded = isOpen(item, i)}
    {@const body = !!(item.children || detail)}
    {@const toggles = body && (item.collapsible ?? collapsible)}
    <li class="ca-timeline__item">
      <div class="ca-timeline__track">
        {#if Icon}
          <span class="ca-timeline__icon ca-timeline__icon--{item.variant ?? 'default'}" aria-hidden="true">
            <Icon size={14} />
          </span>
        {:else}
          <div class="ca-timeline__dot ca-timeline__dot--{item.variant ?? 'default'}"></div>
        {/if}
        {#if i < shown.length - 1}
          <div class="ca-timeline__connector"></div>
        {/if}
      </div>
      <div class="ca-timeline__content">
        <div class="ca-timeline__header">
          {#if toggles}
            <button
              type="button"
              class="ca-timeline__toggle"
              aria-expanded={unfolded}
              aria-controls={ids.item('detail', i)}
              onclick={() => (toggled[i] = !unfolded)}
            >
              {@render name(item, i)}
              <ChevronDown size={14} class="ca-timeline__chevron" aria-hidden="true" />
            </button>
          {:else}
            {@render name(item, i)}
          {/if}
          {#if meta}
            <span class="ca-timeline__meta" data-custom>{@render meta(item, i)}</span>
          {:else if item.meta}
            <span class="ca-timeline__meta">{item.meta}</span>
          {/if}
          {#if item.date}
            <time class="ca-timeline__date">{item.date}</time>
          {/if}
        </div>
        {#if item.description}
          <p class="ca-timeline__desc">{item.description}</p>
        {/if}
        {#if body}
          <div id={ids.item('detail', i)} class="ca-timeline__detail" hidden={toggles && !unfolded}>
            {#if item.children}{@render item.children()}{:else}{@render detail?.(item, i)}{/if}
          </div>
        {/if}
      </div>
    </li>
  {/each}
</ol>
{#if hidden}
  <!-- One button that stays: focus is still on it after it changes the list. -->
  <button type="button" class="ca-timeline__more" aria-expanded={expanded} aria-controls={rest.id ?? uid} onclick={() => (expanded = !expanded)}>
    {expanded
      ? (lessLabel ?? t().timeline.less)
      : typeof moreLabel === 'function'
        ? moreLabel(hidden)
        : (moreLabel ?? t().timeline.more(hidden))}
  </button>
{/if}
