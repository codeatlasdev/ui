<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { getContext } from 'svelte';
  import type { Snippet } from 'svelte';
  import { ChevronDown } from '@lucide/svelte';
  import { createIds, createPresence } from '../../primitives/index.js';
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
      <span class="ca-accordion-item__title">{title}</span>
      {#if trailing}<span class="ca-accordion-item__trailing">{@render trailing()}</span>{/if}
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

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    :global(.ca-accordion-item) {
      background: var(--ca-glass-tint-ultra-thin);
      border: var(--ca-border-width) solid var(--ca-glass-border);
      border-radius: var(--ca-radius-lg);
      overflow: hidden;
    }

    /* flush: no box. Padding-inline is 0 so the title, chevron and body sit on the parent's gutter. */
    :global(.ca-accordion[data-variant='flush'] > .ca-accordion-item) {
      --ca-blur-role: none;
      background: transparent;
      border: none;
      border-radius: 0;
      overflow: visible;
    }

    :global(.ca-accordion[data-variant='flush'][data-divided] > .ca-accordion-item + .ca-accordion-item) {
      border-top: var(--ca-border-width) solid var(--ca-outline-subtle);
    }

    :global(.ca-accordion-item__header) {
      margin: 0;
      padding: 0;
    }

    :global(.ca-accordion-item__trigger) {
      display: flex;
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      gap: var(--ca-space-3);
      min-height: var(--ca-space-12);
      padding: var(--ca-space-2) var(--ca-space-4);
      background: transparent;
      border: none;
      cursor: pointer;
      font-family: var(--ca-font-sans);
      font-size: var(--ca-font-size-body1);
      font-weight: var(--ca-font-weight-medium);
      line-height: var(--ca-line-height-snug);
      color: var(--ca-text-primary);
      text-align: start;
      transition: background var(--ca-paint-fast) var(--ca-ease-standard);
    }

    :global(.ca-accordion[data-variant='flush'] > .ca-accordion-item > .ca-accordion-item__header > .ca-accordion-item__trigger) {
      min-height: var(--ca-touch-target);
      padding-inline: 0;
    }

    :global(.ca-accordion-item__trigger:hover) {
      background: var(--ca-action-hover);
    }

    :global(.ca-accordion-item__trigger:active:not([disabled])) {
      background: var(--ca-action-selected);
    }

    :global(.ca-accordion-item__trigger) { --ca-focus-offset: calc(var(--ca-border-width-focus) * -1); }

    :global(.ca-accordion-item__trigger[data-state='open'] .ca-accordion-item__chevron) {
      transform: rotate(180deg);
    }

    :global(.ca-accordion-item__title) {
      flex: 1;
      min-width: 0;
      overflow-wrap: anywhere;
    }

    :global(.ca-accordion-item__trailing) {
      flex-shrink: 0; max-width: 50%; text-align: end; font-variant-numeric: tabular-nums;
      font-weight: var(--ca-font-weight-regular); color: var(--ca-text-secondary);
    }

    :global(.ca-accordion-item__chevron) {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      color: var(--ca-text-secondary);
      transition: transform var(--ca-duration-base) var(--ca-ease-spring);
    }

    :global(.ca-accordion-item__content) {
      overflow: hidden;
    }

    :global(.ca-accordion-item__content[data-state='closed']) {
      animation: ca-accordion-up calc(var(--ca-duration-base) * var(--ca-paint-scale, 1)) var(--ca-ease-standard) both;
    }

    :global(.ca-accordion-item__content:where([data-moved])[data-state='open']) {
      animation: ca-accordion-down calc(var(--ca-duration-base) * var(--ca-paint-scale, 1)) var(--ca-ease-standard);
    }

    :global(.ca-accordion-item__body) {
      padding: 0 var(--ca-space-4) var(--ca-space-4);
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-secondary);
      line-height: var(--ca-line-height-prose);
    }

    :global(.ca-accordion[data-variant='flush'] > .ca-accordion-item > .ca-accordion-item__content > .ca-accordion-item__body) {
      padding-inline: 0;
    }

    @keyframes ca-accordion-down {
      from { height: 0; opacity: 0; }
      to { height: var(--ca-accordion-height); opacity: 1; }
    }

    @keyframes ca-accordion-up {
      from { height: var(--ca-accordion-height); opacity: 1; }
      to { height: 0; opacity: 0; }
    }
}
</style>
