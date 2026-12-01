<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import type { Snippet } from 'svelte';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
    class?: string;
    children?: Snippet;
  }

  let { class: className = '', children, ...rest }: Props = $props();
</script>

<!-- The secondary row of a card (id, date, owner): 12px, secondary text, wraps, tabular numbers. -->
<div {...rest} class="ca-card-meta {className}">{@render children?.()}</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  .ca-card-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 var(--ca-space-2);
    color: var(--ca-text-secondary);
    font-size: var(--ca-font-size-caption);
    font-weight: var(--ca-kanban-text-weight, 450);
    font-variant-numeric: tabular-nums;
    line-height: var(--ca-line-height-snug);
  }
}
</style>
