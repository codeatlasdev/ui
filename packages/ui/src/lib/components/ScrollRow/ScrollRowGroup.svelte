<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';

  /** Other attributes go to the group element. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role' | 'aria-label'> {
    /** Accessible name of the group ("Lists"). Without it the group is a plain wrapper. */
    label?: string;
    class?: string;
    children?: Snippet;
  }

  let { label, class: className = '', children, ...rest }: Props = $props();
</script>

<div {...rest} role={label ? 'group' : undefined} aria-label={label} class="ca-scroll-row-group {className}">
  {@render children?.()}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* Never shrinks: a group is as wide as its items, so the next group starts after it. */
    .ca-scroll-row-group {
      display: flex;
      align-items: center;
      gap: var(--ca-space-1-5);
      flex-shrink: 0;
      width: max-content;
    }
    .ca-scroll-row-group > :global(*) { flex-shrink: 0; }
}
</style>
