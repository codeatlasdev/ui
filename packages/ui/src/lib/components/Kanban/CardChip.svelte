<script lang="ts">
  import { safeColor } from '../../utils/safe-color.js';
  import type { HTMLAttributes } from 'svelte/elements';
  import type { Snippet } from 'svelte';

  /** Other attributes go to the root `<span>`. */
  interface Props extends Omit<HTMLAttributes<HTMLSpanElement>, 'class' | 'children'> {
    /** Colour of the 9px dot before the label (a label or priority colour): any CSS colour or token. Only the dot and the icon carry colour. */
    dot?: string;
    /** A 14px icon before the label (an `@lucide/svelte` icon, `aria-hidden`). */
    icon?: Snippet;
    class?: string;
    children?: Snippet;
  }

  let { dot, icon, class: className = '', children, ...rest }: Props = $props();
</script>

<!-- A quiet chip for a card: 24px (20px in `density="compact"`), no fill of its own on the card. -->
<span {...rest} class="ca-card-chip {className}">
  {#if dot}
    <span class="ca-card-chip__dot" style:--ca-card-chip-color={safeColor(dot, 'CardChip')} aria-hidden="true"></span>
  {/if}
  {#if icon}
    <span class="ca-card-chip__icon" aria-hidden="true">{@render icon()}</span>
  {/if}
  {@render children?.()}
</span>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  .ca-card-chip {
    display: inline-flex;
    align-items: center;
    gap: var(--ca-space-1);
    max-width: 100%;
    height: var(--ca-kanban-chip-h, var(--ca-space-6));
    padding-inline: var(--ca-space-2);
    border-radius: var(--ca-radius-pill);
    color: var(--ca-text-secondary);
    font-size: var(--ca-font-size-caption);
    font-weight: var(--ca-kanban-text-weight, 450);
    line-height: 1;
    white-space: nowrap;
  }
  .ca-card-chip__dot {
    flex: none;
    width: var(--ca-card-chip-dot-size, calc(var(--ca-space-unit) * 2.25));
    height: var(--ca-card-chip-dot-size, calc(var(--ca-space-unit) * 2.25));
    border-radius: var(--ca-radius-pill);
    background: var(--ca-card-chip-color);
  }
  .ca-card-chip__icon { display: inline-flex; flex: none; width: var(--ca-card-chip-icon-size, calc(var(--ca-space-unit) * 3.5)); height: var(--ca-card-chip-icon-size, calc(var(--ca-space-unit) * 3.5)); }
  .ca-card-chip__icon :global(svg) { width: 100%; height: 100%; }
  @media (forced-colors: active) {
    .ca-card-chip__dot { background: Highlight; forced-color-adjust: none; }
  }
}
</style>
