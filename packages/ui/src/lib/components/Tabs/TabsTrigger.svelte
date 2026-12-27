<script lang="ts">
  import { useLocale } from '../../i18n/state.svelte.js';
  import { formatNumber } from '../../utils/format.js';
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import { getTabsContext, idKey } from './tabs-context.js';
  import './tabs-trigger.css';
  import '../Button/label-icon.css';
  import './tabs-marker.css';

  interface Props extends Omit<HTMLButtonAttributes, 'class' | 'children' | 'value' | 'type' | 'role'> {
    value: string;
    disabled?: boolean;
    /** How many records the tab holds, after the label: grouped digits, part of the tab's name. `0` shows. */
    count?: number;
    /** Leading icon in a fixed box (`aria-hidden`, so the label stays the accessible name). */
    icon?: Snippet;
    /**
     * The icon is a brand mark (fixed colors, not a `currentColor` glyph): it is never recolored
     * by the active, hover or disabled state. Pair with `SchemeAsset` for light/dark variants.
     */
    brandIcon?: boolean;
    class?: string;
    children?: Snippet;
  }

  let {
    value,
    disabled = false,
    count,
    icon,
    brandIcon = false,
    class: className = '',
    children,
    onclick,
    onfocus,
    ...rest
  }: Props = $props();

  const tabs = getTabsContext();
  const locale = useLocale();
  const active = $derived(tabs.value === value);
</script>

<button
  {...rest}
  type="button"
  role="tab"
  id={tabs.ids.item('tab', idKey(value))}
  aria-selected={active}
  aria-controls={tabs.hasPanel(value) ? tabs.ids.item('panel', idKey(value)) : undefined}
  {disabled}
  data-state={active ? 'active' : 'inactive'}
  data-value={value}
  data-orientation={tabs.orientation}
  data-disabled={disabled ? '' : undefined}
  class="ca-tabs-trigger {className}"
  data-variant={tabs.variant}
  onclick={(e) => {
    onclick?.(e);
    tabs.select(value);
  }}
  onfocus={(e) => {
    onfocus?.(e);
    if (tabs.activation === 'automatic') tabs.select(value);
  }}
>
  {#if active}<span class="ca-tabs-trigger__marker" aria-hidden="true"></span>{/if}
  {#if icon}
    <span class="ca-tabs-trigger__icon" data-brand={brandIcon ? '' : undefined} aria-hidden="true">{@render icon()}</span>
  {/if}
  {#if children}<span class="ca-tabs-trigger__label">{@render children()}</span>{/if}
  {#if count !== undefined}<span class="ca-tabs-trigger__count">{formatNumber(count, locale())}</span>{/if}
</button>
