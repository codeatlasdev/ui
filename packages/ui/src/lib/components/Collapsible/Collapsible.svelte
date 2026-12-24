<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { ChevronDown } from '@lucide/svelte';
  import type { Snippet } from 'svelte';
  import { createIds, createPresence } from '../../primitives/index.js';
  import { createMoved } from '../../primitives/moved.js';
  import type { HeadingLevel } from '../../types.js';
  import './collapsible.css';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'class' | 'children'> {
    title: string;
    open?: boolean;
    disabled?: boolean;
    /** `boxed` (default): bordered, rounded box. `flush`: no box, inherits the parent's gutter. */
    variant?: 'boxed' | 'flush';
    /** With `variant="flush"`: a subtle top border separates this section from the previous one. */
    divided?: boolean;
    /** Number shown right after the title (tabular numerals). It describes the trigger; the name stays the title. */
    count?: number;
    /** An icon button or link at the end of the header, outside the trigger: using it never toggles the section. */
    actions?: Snippet;
    /** `compact`: a 32px header with caption text (44px under a coarse pointer) and a body right under it, as `PropertyList density="compact"`. */
    density?: 'compact' | 'comfortable';
    /** Puts the title in the heading outline at this level, the button inside it. Unset: not a heading. */
    headingLevel?: HeadingLevel;
    onOpenChange?: (open: boolean) => void;
    class?: string;
    children?: Snippet;
  }

  let {
    title,
    open = $bindable(false),
    disabled = false,
    variant = 'boxed',
    divided = false,
    count,
    actions,
    density = 'comfortable',
    headingLevel,
    onOpenChange,
    class: className = '',
    children,
    ...rest
  }: Props = $props();

  const uid = $props.id();
  const ids = createIds(uid);
  const presence = createPresence(() => open);
  const moved = createMoved(() => open);
  const dataState = $derived(open ? 'open' : 'closed');

  let content = $state<HTMLElement>();

  function toggle() {
    if (disabled) return;
    open = !open;
    onOpenChange?.(open);
  }

  // Natural height drives the open/close height animation (CSS reads --ca-collapsible-height).
  function measure(node: HTMLElement) {
    node.style.setProperty('--ca-collapsible-height', `${node.scrollHeight}px`);
  }

  $effect(() => {
    if (content && presence.present) measure(content);
  });
</script>

<div {...rest}
  class="ca-collapsible {className}"
  data-state={dataState}
  data-variant={variant}
  data-divided={divided ? '' : undefined}
  data-disabled={disabled ? '' : undefined}
  data-density={density}
>
  <svelte:element this={headingLevel ? `h${headingLevel}` : 'div'} class="ca-collapsible__heading">
    <button
      type="button"
      id={ids.part('trigger')}
      class="ca-collapsible__trigger"
      data-ca-blur="ultra-thin"
      aria-expanded={open}
      aria-controls={ids.part('content')}
      aria-describedby={count !== undefined ? ids.part('count') : undefined}
      data-state={dataState}
      data-disabled={disabled ? '' : undefined}
      {disabled}
      onclick={toggle}
    >
      <span class="ca-collapsible__title">{title}</span>
      {#if count !== undefined}<span class="ca-collapsible__count" id={ids.part('count')} aria-hidden="true">{count}</span>{/if}
      <ChevronDown size={16} class="ca-collapsible__chevron" />
    </button>
  </svelte:element>
  {#if actions}<div class="ca-collapsible__actions">{@render actions()}</div>{/if}
  <div
      bind:this={content}
      {@attach presence.ref}
      id={ids.part('content')}
      class="ca-collapsible__content"
      data-state={dataState}
      data-moved={moved() ? '' : undefined}
      data-disabled={disabled ? '' : undefined}
      hidden={!presence.present}
    >
      <div class="ca-collapsible__body">
        {@render children?.()}
      </div>
    </div>
</div>
