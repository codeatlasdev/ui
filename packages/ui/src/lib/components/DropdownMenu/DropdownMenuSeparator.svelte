<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';

  /** Visual and semantic divider between menu item groups. Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'role' | 'aria-orientation'> {
    class?: string;
  }

  let { class: className = '', ...rest }: Props = $props();
</script>

<div {...rest} role="separator" aria-orientation="horizontal" class="ca-dropdown-sep {className}"></div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    :global(.ca-dropdown-sep) {
      height: var(--ca-border-width);
      background: var(--ca-outline-subtle);
      margin: var(--ca-space-1) var(--ca-space-2);
    }
}
</style>
