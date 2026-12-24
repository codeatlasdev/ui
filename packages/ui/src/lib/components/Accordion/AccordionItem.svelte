<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { getContext } from 'svelte';
  import type { Snippet } from 'svelte';
  import { ChevronDown } from '@lucide/svelte';
  import { createIds, createPresence } from '../../primitives/index.js';
  import './accordion-item.css';
  import { createMoved } from '../../primitives/moved.js';
  import { ACCORDION_KEY, type AccordionContext } from './Accordion.svelte';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'class' | 'children'> {
    value: string;
    title: string;
    /** At the end of the header, before the chevron: a total, a count, a badge. Read after the title; nothing to press. */
    trailing?: Snippet;
    class?: string;
    children?: Snippet;
  }

  let { value, title, trailing, class: className = '', children, ...rest }: Props = $props();

  const accordion = getContext<AccordionContext | undefined>(ACCORDION_KEY);
  if (!accordion) throw new Error('AccordionItem must be used inside <Accordion>');

  const uid = $props.id();
  const ids = createIds(uid);
  const open = $derived(accordion.isOpen(value));
  const presence = createPresence(() => open);
  const moved = createMoved(() => open);
  const dataState = $derived(open ? 'open' : 'closed');

  let content = $state<HTMLElement>();

  // Natural height drives the open/close height animation (CSS reads --ca-accordion-height).
  $effect(() => {
    if (content && presence.present) {
      content.style.setProperty('--ca-accordion-height', `${content.scrollHeight}px`);
    }
  });
</script>

<div {...rest} class="ca-accordion-item {className}" data-ca-blur="ultra-thin" data-state={dataState} data-orientation="vertical">
  <h2 class="ca-accordion-item__header" data-state={dataState} data-orientation="vertical">
    <button
      type="button"
      id={ids.part('trigger')}
      class="ca-accordion-item__trigger"
      aria-expanded={open}
      aria-controls={ids.part('content')}
      data-state={dataState}
      data-orientation="vertical"
      onclick={() => accordion.toggle(value)}
    >
      <span class="ca-accordion-item__text">
        <span class="ca-accordion-item__title">{title}</span>
        {#if trailing}<span class="ca-accordion-item__trailing">{@render trailing()}</span>{/if}
      </span>
      <span class="ca-accordion-item__chevron" aria-hidden="true">
        <ChevronDown size={16} stroke-width={2} />
      </span>
    </button>
  </h2>
  <div
      bind:this={content}
      {@attach presence.ref}
      id={ids.part('content')}
      class="ca-accordion-item__content"
      role="region"
      aria-labelledby={ids.part('trigger')}
      data-state={dataState}
      data-moved={moved() ? '' : undefined}
      data-orientation="vertical"
      hidden={!presence.present}
    >
      <div class="ca-accordion-item__body">
        {@render children?.()}
      </div>
    </div>
</div>
