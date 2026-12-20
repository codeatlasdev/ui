<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { ChevronDown } from '@lucide/svelte';
  import type { Snippet } from 'svelte';
  import { createIds, createPresence } from '../../primitives/index.js';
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
    /** Number shown beside the title (tabular numerals), outside the trigger. */
    count?: number;
    /** An icon button or link at the end of the header, outside the trigger: using it never toggles the section. */
    actions?: Snippet;
    /** `compact`: a 32px header with caption text (44px under a coarse pointer), as `PropertyList density="compact"`. */
    density?: 'compact' | 'comfortable';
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
    onOpenChange,
    class: className = '',
    children,
    ...rest
  }: Props = $props();

  const uid = $props.id();
  const ids = createIds(uid);
  const presence = createPresence(() => open);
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
  <button
    type="button"
    id={ids.part('trigger')}
    class="ca-collapsible__trigger"
    data-ca-blur="ultra-thin"
    aria-expanded={open}
    aria-controls={ids.part('content')}
    data-state={dataState}
    data-disabled={disabled ? '' : undefined}
    {disabled}
    onclick={toggle}
  >
    <span class="ca-collapsible__title">{title}</span>
    <ChevronDown size={16} class="ca-collapsible__chevron" />
  </button>
  {#if count !== undefined}<span class="ca-collapsible__count">{count}</span>{/if}
  {#if actions}<div class="ca-collapsible__actions">{@render actions()}</div>{/if}
  <div
      bind:this={content}
      {@attach presence.ref}
      id={ids.part('content')}
      class="ca-collapsible__content"
      data-state={dataState}
      data-disabled={disabled ? '' : undefined}
      hidden={!presence.present}
    >
      <div class="ca-collapsible__body">
        {@render children?.()}
      </div>
    </div>
</div>
