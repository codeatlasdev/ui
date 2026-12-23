<script lang="ts" module>
  import type { IconComponent } from '../../types.js';

  /** `T`: the option values, e.g. a literal union (`'list' | 'grid'`); `string` when omitted (#1235). */
  export interface ToggleGroupItem<T extends string = string> {
    value: T;
    label?: string;
    icon?: IconComponent;
    /** A CSS colour: a decorative swatch before the label. */
    color?: string;
    disabled?: boolean;
    /** Required for icon-only items (no `label`). */
    'aria-label'?: string;
  }

  /** The value of a group in mode `M`: one `T` (`''` once cleared) for `single`, `T[]` for `multiple`, either when `M` is only known at run time. */
  export type ToggleGroupValue<T extends string, M extends 'single' | 'multiple'> = M extends 'multiple' ? T[] : T | '';
</script>

<script lang="ts" generics="T extends string = string, M extends 'single' | 'multiple' = 'single'">
  import { untrack, type Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { rovingFocus } from '../../primitives/index.js';
  import './toggle-group.css';
  import ItemContent from './ItemContent.svelte';

  /** Other attributes go to the root `<div>`. */
  interface Common extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'aria-label' | 'onchange' | 'role'> {
    items: ToggleGroupItem<T>[];
    /** Draws the inside of each button instead of the icon and label. The button is still named by `aria-label`, else `label`. */
    item?: Snippet<[{ item: ToggleGroupItem<T>; selected: boolean }]>;
    size?: 'sm' | 'md';
    variant?: 'outlined' | 'ghost';
    disabled?: boolean;
    orientation?: 'horizontal' | 'vertical';
    /**
     * Keep a selection: pressing the pressed item (the last one, for `multiple`) does nothing
     * instead of clearing it, like a radio group. An empty group still selects on the first press.
     */
    required?: boolean;
    class?: string;
    'aria-label'?: string;
  }
  /**
   * `T` is inferred from `items`, so a literal union (`'list' | 'grid'`) stays narrow (#1235); `M` from
   * `type` (`single` when omitted, both shapes for a `type` only known at run time), so `onchange` is typed
   * by the mode written, with no annotation (#1806).
   * `single`: `value` is one `T`, or `''` once the pressed item is pressed again (not with `required`).
   * `multiple`: `value` is the pressed `T[]`, in the order of `items`.
   */
  interface Props extends Common {
    /** `single` (radios, one tab stop) or `multiple` (independent toggle buttons). */
    type?: M;
    /** Bindable. `T` for single (`''` once cleared), `T[]` for multiple. */
    value?: ToggleGroupValue<T, M>;
    onchange?: (value: ToggleGroupValue<T, M>) => void;
  }

  let {
    type = 'single' as M,
    value = $bindable(),
    items,
    item: itemContent,
    size = 'md',
    variant = 'outlined',
    disabled = false,
    orientation = 'horizontal',
    required = false,
    class: className = '',
    'aria-label': ariaLabel,
    onchange,
    ...rest
  }: Props = $props();
  // The mode-typed props are for callers; inside, one shape for both modes, written in one place.
  type Value = T | '' | T[];
  const write = (next: Value, notify = true) => {
    value = next as ToggleGroupValue<T, M>;
    if (notify) (onchange as ((v: Value) => void) | undefined)?.(next);
  };

  // Normalise bindable value so it always has the shape matching `type`.
  if (value === undefined) untrack(() => write(type === 'multiple' ? [] : '', false));

  const multiple = $derived(type === 'multiple');
  const selected = $derived.by((): T[] => {
    const v = value as Value | undefined;
    return Array.isArray(v) ? v : v ? [v] : [];
  });

  function toggle(item: ToggleGroupItem<T>) {
    if (disabled || item.disabled) return;
    if (required && selected.length === 1 && selected[0] === item.value) return;
    if (multiple) {
      const next = selected.includes(item.value)
        ? selected.filter((v) => v !== item.value)
        : // keep the order of `items`, not click order
          items.map((i) => i.value).filter((v) => v === item.value || selected.includes(v));
      write(next);
    } else {
      // Pressing the active item again clears a single group (unless `required`, returned above).
      write(selected[0] === item.value ? '' : item.value);
    }
  }

  // Single groups are radios (one tab stop, arrows move focus); multiple are independent
  // toggle buttons that each stay in the tab order.
  function roving(node: HTMLElement) {
    if (multiple) return;
    return rovingFocus(node, { selector: '.ca-toggle-group__item', orientation });
  }
</script>

<div {...rest}
  role="group"
  aria-label={ariaLabel}
  data-orientation={orientation}
  data-disabled={disabled ? '' : undefined}
  class="ca-toggle-group ca-toggle-group--{variant} ca-toggle-group--{size} {className}"
  {@attach roving}
>
  {#each items as item (item.value)}
    {@const on = selected.includes(item.value)}
    {@const off = disabled || !!item.disabled}
    <button
      type="button"
      role={multiple ? undefined : 'radio'}
      aria-checked={multiple ? undefined : on}
      aria-pressed={multiple ? on : undefined}
      aria-label={item['aria-label'] ?? (itemContent ? item.label : undefined)}
      disabled={off}
      data-state={on ? 'on' : 'off'}
      data-disabled={off ? '' : undefined}
      data-orientation={orientation}
      class="ca-toggle-group__item"
      onclick={() => toggle(item)}
    >
      <ItemContent {item} selected={on} {size} content={itemContent} />
    </button>
  {/each}
</div>
