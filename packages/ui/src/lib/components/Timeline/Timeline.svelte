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
    /** Collapsible detail. The label becomes the button of a disclosure that shows it. */
    children?: Snippet;
    /** Start with the detail expanded. */
    open?: boolean;
  }
</script>

<script lang="ts" generics="T extends TimelineItem">
  import type { HTMLOlAttributes } from 'svelte/elements';
  import { ChevronDown } from '@lucide/svelte';
  import { createIds } from '../../primitives/index.js';
  import './timeline.css';

  /** Other attributes go to the root `<ol>`. */
  interface Props extends Omit<HTMLOlAttributes, 'class'> {
    items: T[];
    /**
     * The detail of every item, from the item and its index: a timeline built from data (a run log) needs no
     * snippet per item. Collapsible like `children`, which wins for an item that has its own.
     */
    detail?: Snippet<[T, number]>;
    class?: string;
  }

  let { items, detail, class: className = '', ...rest }: Props = $props();

  const uid = $props.id();
  const ids = createIds(uid);
  // Index -> expanded, only for the entries the user toggled; an untouched entry reads `item.open`.
  let toggled = $state<Record<number, boolean>>({});
  const isOpen = (item: TimelineItem, i: number) => toggled[i] ?? item.open ?? false;
</script>

<ol {...rest} class="ca-timeline {className}">
  {#each items as item, i}
    {@const Icon = item.icon}
    {@const expanded = isOpen(item, i)}
    {@const collapsible = !!(item.children || detail)}
    <li class="ca-timeline__item">
      <div class="ca-timeline__track">
        {#if Icon}
          <span class="ca-timeline__icon ca-timeline__icon--{item.variant ?? 'default'}" aria-hidden="true">
            <Icon size={14} />
          </span>
        {:else}
          <div class="ca-timeline__dot ca-timeline__dot--{item.variant ?? 'default'}"></div>
        {/if}
        {#if i < items.length - 1}
          <div class="ca-timeline__connector"></div>
        {/if}
      </div>
      <div class="ca-timeline__content">
        <div class="ca-timeline__header">
          {#if collapsible}
            <button
              type="button"
              class="ca-timeline__toggle"
              aria-expanded={expanded}
              aria-controls={ids.item('detail', i)}
              onclick={() => (toggled[i] = !expanded)}
            >
              <span class="ca-timeline__label">{item.label}</span>
              <ChevronDown size={14} class="ca-timeline__chevron" aria-hidden="true" />
            </button>
          {:else}
            <span class="ca-timeline__label">{item.label}</span>
          {/if}
          {#if item.meta}
            <span class="ca-timeline__meta">{item.meta}</span>
          {/if}
          {#if item.date}
            <time class="ca-timeline__date">{item.date}</time>
          {/if}
        </div>
        {#if item.description}
          <p class="ca-timeline__desc">{item.description}</p>
        {/if}
        {#if collapsible}
          <div id={ids.item('detail', i)} class="ca-timeline__detail" hidden={!expanded}>
            {#if item.children}{@render item.children()}{:else}{@render detail?.(item, i)}{/if}
          </div>
        {/if}
      </div>
    </li>
  {/each}
</ol>
