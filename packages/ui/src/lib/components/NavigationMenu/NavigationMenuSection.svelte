<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { uid } from '../../utils/index.js';

  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role'> {
    class?: string;
    /** Section heading, a small caps label above its links. It names the group for a screen reader. */
    title: string;
    /** `NavigationMenuLink`s. */
    children?: Snippet;
  }

  let { class: className = '', title, children, ...rest }: Props = $props();

  const titleId = uid('navmenu-section');
</script>

<div {...rest} role="group" aria-labelledby={titleId} class="ca-navmenu__section {className}">
  <div id={titleId} class="ca-navmenu__section-title">{title}</div>
  {@render children?.()}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    :global(.ca-navmenu__section) {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-0-5, 2px);
      min-inline-size: 0;
    }
    :global(.ca-navmenu__section-title) {
      padding: var(--ca-space-1) var(--ca-space-3);
      color: var(--ca-text-secondary);
      font-size: var(--ca-font-size-caption);
      font-weight: var(--ca-font-weight-semibold);
      letter-spacing: var(--ca-navmenu-section-title-tracking, 0.04em);
      text-transform: uppercase;
    }
}
</style>
