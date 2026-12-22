<script lang="ts">
  /**
   * FilterGroup: inline filter chips for list toolbars.
   *
   * Usage:
   *   <FilterGroup
   *     label="Role"
   *     options={[{ value: 'Admin', label: 'Admin' }, { value: 'Editor', label: 'Editor' }]}
   *     bind:value={roleFilter}
   *   />
   *
   * 'all' is included automatically. Clicking the active item deselects it (back to 'all').
   */
  import type { HTMLAttributes } from "svelte/elements";
  interface Option {
    value: string;
    label: string;
  }

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, "onchange" | "class" | "role" | "aria-label"> {
    label?:   string;
    options:  Option[];
    value?:   string;
    onchange?: (value: string) => void;
    class?:   string;
  }

  let {
    label,
    options,
    value = $bindable('all'),
    onchange,
    class: className = '',
    ...rest
  }: Props = $props();

  function select(v: string) {
    const next = value === v ? 'all' : v;
    value = next;
    onchange?.(next);
  }
</script>

<div {...rest} class="ca-filter-group {className}" role="group" aria-label={label}>
  {#if label}
    <span class="ca-filter-group__label">{label}</span>
  {/if}
  {#each options as opt}
    {@const active = value === opt.value}
    <button
      type="button"
      class={['ca-filter-group__item', { active }]}
      aria-pressed={active}
      onclick={() => select(opt.value)}
    >
      {opt.label}
    </button>
  {/each}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-filter-group {
      display: inline-flex;
      align-items: center;
      /* More options than the row holds: the pills wrap inside the group instead of running past the edge. */
      flex-wrap: wrap;
      max-width: 100%;
      gap: var(--ca-space-0-5);
      padding: var(--ca-space-1);
      /* Half of one row: a pill on one line, and still a rounded box, not a blob, when the pills wrap. */
      border-radius: calc(var(--ca-space-4) + var(--ca-border-width));
      background: var(--ca-action-hover);
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      flex-shrink: 0;
    }

    .ca-filter-group__label {
      font-size: var(--ca-font-size-micro);
      font-weight: var(--ca-font-weight-semibold);
      color: var(--ca-text-secondary);
      text-transform: uppercase;
      letter-spacing: var(--ca-overline-tracking);
      padding: 0 var(--ca-space-1-5) 0 var(--ca-space-1);
      user-select: none;
    }

    .ca-filter-group__item {
      height: var(--ca-space-6);
      padding: 0 var(--ca-space-2-5);
      border-radius: var(--ca-radius-pill);
      border: none;
      background: transparent;
      cursor: pointer;
      font-size: var(--ca-font-size-caption);
      font-weight: var(--ca-font-weight-medium);
      font-family: inherit;
      color: var(--ca-text-secondary);
      white-space: nowrap;
      transition:
        background var(--ca-paint-fast) var(--ca-ease-standard),
        color      var(--ca-paint-fast) var(--ca-ease-standard);
      line-height: 1;
    }

    .ca-filter-group__item:hover {
      color: var(--ca-text-primary);
      background: color-mix(in oklab, var(--ca-text-primary) 8%, transparent);
    }

    .ca-filter-group__item.active {
      background: var(--ca-surface-overlay);
      color: var(--ca-text-primary);
      box-shadow: var(--ca-shadow-xs);
    }

    .ca-filter-group__item { --ca-focus-offset: calc(var(--ca-border-width-focus) * -1); }
}
</style>
