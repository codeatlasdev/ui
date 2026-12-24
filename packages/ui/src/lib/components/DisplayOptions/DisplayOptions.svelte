<script lang="ts" module>
  import type { IconComponent } from '../../types.js';
  import type { DisplayValue } from './display-value.js';

  export type DisplaySection =
    | { kind: 'layout'; id: string; label?: string; options: { id: string; label: string; icon?: IconComponent }[] }
    | { kind: 'select'; id: string; label: string; options: { id: string; label: string }[]; /** Adds a reverse toggle stored as `<id>Reverse`. */ reverse?: boolean }
    | { kind: 'switch'; id: string; label: string }
    | { kind: 'chips'; id: string; label: string; options: { id: string; label: string }[] }
    | { kind: 'title'; label: string };
</script>

<script lang="ts">
  import { ArrowDownUp, SlidersHorizontal } from '@lucide/svelte';
  import { onMount } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { displayOptions } from '../../i18n/groups/displayOptions.js';
  import '../bare-button.css';
  import Popover from '../Popover/Popover.svelte';
  import Select from '../Select/Select.svelte';
  import Switch from '../Switch/Switch.svelte';
  import ToggleGroup from '../ToggleGroup/ToggleGroup.svelte';
  import { ariaShortcut, matchesShortcut, shortcutLabel } from './shortcut.js';
  import { sameDisplayValue } from './display-value.js';

  interface Props {
    sections: DisplaySection[];
    /** Bindable. Serializable: a string per select and layout, a boolean per switch, `{ key: boolean }` per chips section. */
    value: DisplayValue;
    /** What the product ships. With it the button shows the "modified" dot and "Reset" appears. */
    defaults?: DisplayValue;
    /** Overrides the comparison with `defaults` (the hook's `modified`). */
    modified?: boolean;
    /** The value changed, with the id of the section that did. */
    onchange?: (value: DisplayValue, id: string) => void;
    /** "Reset to default" was pressed. Without it the popover resets `value` to `defaults` itself. */
    onreset?: () => void;
    /** Shows "Save as default": the current value should become the default for everyone. */
    onsavedefault?: (value: DisplayValue) => void;
    /** Switches the `layout` section, anywhere on the page outside a text field: `Mod+B` (Command on a Mac). */
    layoutShortcut?: string;
    /** Opens the popover, anywhere outside a text field: `Shift+V`. */
    openShortcut?: string;
    /** Bindable. */
    open?: boolean;
    /** Accessible name of the trigger and the dialog. Default: "Display options". */
    label?: string;
    side?: 'top' | 'right' | 'bottom' | 'left';
    align?: 'start' | 'center' | 'end';
    class?: string;
  }

  let {
    sections,
    value = $bindable(),
    defaults,
    modified,
    onchange,
    onreset,
    onsavedefault,
    layoutShortcut,
    openShortcut,
    open = $bindable(false),
    label,
    side = 'bottom',
    align = 'end',
    class: className = '',
  }: Props = $props();

  const t = useMessages(displayOptions);
  const name = $derived(label ?? t().displayOptions.title);
  const dirty = $derived(modified ?? (defaults ? !sameDisplayValue(value, defaults) : false));

  function set(id: string, next: DisplayValue[string]) {
    value = { ...value, [id]: next };
    onchange?.(value, id);
  }
  function toggleChip(id: string, key: string) {
    const cur = (value[id] ?? {}) as Record<string, boolean>;
    set(id, { ...cur, [key]: !cur[key] });
  }
  function reset() {
    if (onreset) onreset();
    else if (defaults) {
      value = structuredClone($state.snapshot(defaults)) as DisplayValue;
      onchange?.(value, '');
    }
  }

  const layout = $derived(sections.find((s) => s.kind === 'layout'));
  onMount(() => {
    const onKey = (e: KeyboardEvent) => {
      if (openShortcut && matchesShortcut(e, openShortcut)) {
        e.preventDefault();
        open = !open;
      } else if (layoutShortcut && layout?.kind === 'layout' && matchesShortcut(e, layoutShortcut)) {
        e.preventDefault();
        const ids = layout.options.map((o) => o.id);
        const at = ids.indexOf(String(value[layout.id]));
        set(layout.id, ids[(at + 1) % ids.length]);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });
</script>

<Popover bind:open {side} {align} mobile="sheet" title={name} class="ca-display-options {className}">
  {#snippet triggerChild(props)}
    <button
      type="button"
      class="ca-display-options__trigger ca-x-bare-button"
      aria-label={name}
      aria-keyshortcuts={openShortcut ? ariaShortcut(openShortcut) : undefined}
      title={openShortcut ? `${name} (${shortcutLabel(openShortcut)})` : name}
      {...props}
    >
      <SlidersHorizontal size={16} aria-hidden="true" />
      {#if dirty}
        <span class="ca-display-options__dot" aria-hidden="true"></span>
        <span class="ca-sr-only">{t().displayOptions.modified}</span>
      {/if}
    </button>
  {/snippet}

  <div class="ca-display-options__body">
    {#each sections as s, i (s.kind === 'title' ? `t${i}` : s.id)}
      {#if s.kind === 'title'}
        <div class="ca-display-options__title">{s.label}</div>
      {:else if s.kind === 'layout'}
        <div class="ca-display-options__layout">
          <ToggleGroup
            size="sm"
            required
            aria-label={s.label ?? name}
            value={String(value[s.id] ?? '')}
            items={s.options.map((o) => ({ value: o.id, label: o.label, icon: o.icon }))}
            onchange={(v: string | string[]) => typeof v === 'string' && v && set(s.id, v)}
          />
          {#if layoutShortcut}
            <span class="ca-display-options__hint">{t().displayOptions.layoutHint(shortcutLabel(layoutShortcut))}</span>
          {/if}
        </div>
      {:else if s.kind === 'select'}
        <div class="ca-display-options__row">
          <span class="ca-display-options__label" aria-hidden="true">{s.label}</span>
          <span class="ca-display-options__control">
            <Select
              size="sm"
              width="auto"
              label={s.label}
              hideLabel
              value={String(value[s.id] ?? '')}
              options={s.options.map((o) => ({ value: o.id, label: o.label }))}
              onchange={(v: string) => set(s.id, v)}
            />
            {#if s.reverse}
              <button
                type="button"
                class="ca-display-options__flip ca-x-bare-button"
                aria-pressed={!!value[`${s.id}Reverse`]}
                aria-label={t().displayOptions.reverse}
                onclick={() => set(`${s.id}Reverse`, !value[`${s.id}Reverse`])}
              >
                <ArrowDownUp size={14} aria-hidden="true" />
              </button>
            {/if}
          </span>
        </div>
      {:else if s.kind === 'switch'}
        <div class="ca-display-options__row">
          <Switch size="sm" label={s.label} checked={!!value[s.id]} onchange={(c: boolean) => set(s.id, c)} />
        </div>
      {:else if s.kind === 'chips'}
        <div class="ca-display-options__chips" role="group" aria-label={s.label}>
          <span class="ca-display-options__label">{s.label}</span>
          <div class="ca-display-options__chiplist">
            {#each s.options as o (o.id)}
              <button
                type="button"
                class="ca-display-options__chip ca-x-bare-button"
                aria-pressed={!!(value[s.id] as Record<string, boolean> | undefined)?.[o.id]}
                onclick={() => toggleChip(s.id, o.id)}
              >{o.label}</button>
            {/each}
          </div>
        </div>
      {/if}
    {/each}

    {#if dirty || onsavedefault}
      <div class="ca-display-options__foot">
        {#if onsavedefault && dirty}
          <button type="button" class="ca-display-options__link ca-x-bare-button" onclick={() => onsavedefault(value)}>{t().displayOptions.saveDefault}</button>
        {/if}
        {#if dirty}
          <button type="button" class="ca-display-options__link ca-x-bare-button" onclick={reset}>{t().displayOptions.reset}</button>
        {/if}
      </div>
    {/if}
  </div>
</Popover>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  :global(.ca-display-options) {
    --ca-popover-padding: var(--ca-space-3);
    --ca-popover-max-width: 300px;
  }
  .ca-display-options__body {
    display: flex;
    flex-direction: column;
    gap: var(--ca-space-3);
    --ca-display-options-width: 300px;
    width: var(--ca-display-options-width);
    max-width: 100%;
    box-sizing: border-box;
  }
  @media (max-width: 899.98px) {
    .ca-display-options__body { width: 100%; }
  }
  .ca-display-options__trigger {
    box-sizing: border-box;
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--ca-space-8);
    height: var(--ca-space-8);
    border-radius: var(--ca-radius-pill);
    background: var(--ca-surface-sunken, var(--ca-surface-raised));
    color: var(--ca-text-secondary);
    cursor: pointer;
  }
  .ca-display-options__trigger:hover { background: var(--ca-action-hover); color: var(--ca-text-primary); }
  .ca-display-options__trigger[aria-expanded='true'] { color: var(--ca-text-primary); }
  .ca-display-options__dot {
    position: absolute;
    inset-block-start: var(--ca-display-options-dot-top, calc(var(--ca-space-unit) * 1));
    inset-inline-end: var(--ca-display-options-dot-inset-inline-end, calc(var(--ca-space-unit) * 1));
    width: var(--ca-space-2);
    height: var(--ca-space-2);
    border-radius: var(--ca-radius-pill);
    background: var(--ca-brand-fill);
  }
  @media (pointer: coarse), (max-width: 899.98px) {
    .ca-display-options__trigger { width: var(--ca-touch-target); height: var(--ca-touch-target); }
  }
  .ca-display-options__title { color: var(--ca-text-hint); font-size: var(--ca-font-size-caption); text-transform: none; }
  .ca-display-options__layout { display: flex; flex-direction: column; gap: var(--ca-space-1); }
  .ca-display-options__hint { color: var(--ca-text-secondary); font-size: var(--ca-font-size-caption); }
  .ca-display-options__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ca-space-3);
    min-height: var(--ca-space-8);
  }
  .ca-display-options__label {
    color: var(--ca-text-secondary);
    font-size: var(--ca-font-size-caption);
    font-weight: var(--ca-font-weight-medium);
  }
  .ca-display-options__control { display: inline-flex; align-items: center; gap: var(--ca-space-1); min-width: 0; }
  .ca-display-options__flip {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--ca-space-7);
    height: var(--ca-space-7);
    border-radius: var(--ca-radius-md);
    color: var(--ca-text-secondary);
    cursor: pointer;
  }
  .ca-display-options__flip[aria-pressed='true'] { background: var(--ca-action-selected); color: var(--ca-text-primary); }
  .ca-display-options__flip:hover:not([aria-pressed='true']) { background: var(--ca-action-hover); }
  .ca-display-options__chips { display: flex; flex-direction: column; gap: var(--ca-space-2); }
  .ca-display-options__chiplist { display: flex; flex-wrap: wrap; gap: var(--ca-space-1); }
  .ca-display-options__chip {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    height: var(--ca-space-6);
    padding-inline: var(--ca-space-2);
    border-radius: var(--ca-radius-pill);
    background: var(--ca-surface-sunken, var(--ca-surface-raised));
    color: var(--ca-text-secondary);
    font-size: var(--ca-font-size-caption);
    font-weight: var(--ca-font-weight-medium);
    cursor: pointer;
  }
  .ca-display-options__chip[aria-pressed='true'] { background: var(--ca-action-selected); color: var(--ca-text-primary); }
  .ca-display-options__chip:hover { color: var(--ca-text-primary); }
  .ca-display-options__foot {
    display: flex;
    justify-content: flex-end;
    gap: var(--ca-space-3);
    padding-block-start: var(--ca-space-2);
    border-block-start: var(--ca-border-width) solid var(--ca-outline-subtle);
  }
  .ca-display-options__link {
    box-sizing: border-box;
    padding: var(--ca-space-1) var(--ca-space-2);
    border-radius: var(--ca-radius-md);
    color: var(--ca-text-secondary);
    font-size: var(--ca-font-size-caption);
    cursor: pointer;
  }
  .ca-display-options__link:hover { background: var(--ca-action-hover); color: var(--ca-text-primary); }
  @media (pointer: coarse), (max-width: 899.98px) {
    .ca-display-options__chip,
    .ca-display-options__flip,
    .ca-display-options__link { min-height: var(--ca-touch-target); }
    .ca-display-options__flip { width: var(--ca-touch-target); }
    .ca-display-options__chip { padding-inline: var(--ca-space-3); }
    .ca-display-options__row { min-height: var(--ca-touch-target); }
  }
  @media (forced-colors: active) {
    .ca-display-options__dot { background: Highlight; forced-color-adjust: none; }
    .ca-display-options__chip[aria-pressed='true'], .ca-display-options__flip[aria-pressed='true'] { outline: var(--ca-border-width-strong) solid Highlight; }
  }
}
</style>
