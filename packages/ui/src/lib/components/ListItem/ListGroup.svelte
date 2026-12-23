<script lang="ts">
  import { setContext, type Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { LIST_GROUP } from './context.js';

  /**
   * ListGroup: a list of `ListItem` rows with dividers and an optional heading (a grouped list).
   *
   *   <ListGroup label="Recent payments" variant="inset">
   *     {#each payments as p (p.id)}<ListItem title={p.payee} value={p.amount} href={p.href} />{/each}
   *   </ListGroup>
   *
   * Other attributes go to the root `<div>`.
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
    /** Visible heading; it names the list. */
    label?: string;
    /** `plain`: rows with dividers. `inset`: the same in a bordered rounded box. `cards`: each row its own card. */
    variant?: 'plain' | 'inset' | 'cards';
    class?: string;
    /** The `ListItem`s. */
    children: Snippet;
  }

  let { label, variant = 'plain', class: className = '', children, ...rest }: Props = $props();
  const uid = $props.id();
  setContext(LIST_GROUP, true);
</script>

<div {...rest} class="ca-list-group {className}" data-variant={variant}>
  {#if label}<div class="ca-list-group__label" id={uid}>{label}</div>{/if}
  <ul class="ca-list-group__rows" aria-labelledby={label ? uid : undefined}>{@render children()}</ul>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-list-group { min-width: 0; }
    .ca-list-group__label {
      padding: var(--ca-space-2) var(--ca-list-item-px, var(--ca-space-3));
      font-size: var(--ca-font-size-caption);
      font-weight: var(--ca-font-weight-semibold);
      color: var(--ca-text-secondary);
    }
    .ca-list-group__rows { display: flex; flex-direction: column; margin: 0; padding: 0; list-style: none; }
    .ca-list-group__rows > :global(.ca-list-item:not(:first-child)) {
      border-block-start: var(--ca-border-width) solid var(--ca-outline-subtle);
    }
    /* `:where()`: the current and hover fills of a row win over its card fill. */
    [data-variant='inset'] > .ca-list-group__rows,
    :where([data-variant='cards'] > .ca-list-group__rows > :global(.ca-list-item)) {
      overflow: hidden;
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      border-radius: var(--ca-radius-lg);
      background: var(--ca-surface-raised);
    }
    [data-variant='cards'] > .ca-list-group__rows { gap: var(--ca-space-2); }
}
</style>
