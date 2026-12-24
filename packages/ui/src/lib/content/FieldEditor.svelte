<script lang="ts">
  /**
   * The editor of one field of a block, chosen by the field's kind. A value goes in and a new value comes out
   * (arrays and items are copied, never changed in place), so a list field edits a list of fields the same way
   * and this component draws itself for the items. Internal: `BlockEditor` uses it.
   */
  import type { Snippet } from 'svelte';
  import { Plus, X } from '@lucide/svelte';
  import { scrollFocusable } from '../actions/scroll-focusable.js';
  import Button from '../components/Button/Button.svelte';
  import IconButton from '../components/Button/IconButton.svelte';
  import Checkbox from '../components/Checkbox/Checkbox.svelte';
  import ColorField from '../components/ColorField/ColorField.svelte';
  import Fieldset from '../components/Field/Fieldset.svelte';
  import Select from '../components/Select/Select.svelte';
  import TextField from '../components/TextField/TextField.svelte';
  import { content } from '../i18n/groups/content.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import type { Variable } from '../editor/rich.js';
  import { emptyFields, type Field } from './blocks.js';
  import FieldEditor from './FieldEditor.svelte';
  import { imageField } from './parts.js';
  import TextValue from './TextValue.svelte';

  interface Props {
    field: Field;
    name: string;
    value: unknown;
    onchange: (value: unknown) => void;
    /** Dotted path of this field in its block, to look its problem up. */
    path: string;
    /** Label of a field by its name. */
    labelOf: (name: string, field: Field) => string;
    /** Label of an option of an `enum` field. */
    optionLabel: (name: string, option: string) => string;
    /** The problem text of a path, if any. */
    errorOf: (path: string) => string | undefined;
    /** Number of columns of a `grid` (the length of the field its `columnsFrom` names). */
    columns?: number;
    /** Variables a text field offers after `{{`. */
    variables?: readonly Variable[];
    /** Draws the child blocks of a `blocks` field. */
    nested: Snippet<[unknown, (value: unknown) => void, readonly string[] | undefined, string, string | undefined]>;
  }

  let { field, name, value, onchange, path, labelOf, optionLabel, errorOf, columns, variables, nested }: Props = $props();
  const t = useMessages(content);
  const label = $derived(labelOf(name, field));
  const error = $derived(errorOf(path));
  const text = $derived(typeof value === 'string' ? value : '');
  const items = $derived(Array.isArray(value) ? (value as unknown[]) : []);
  const set = <T,>(list: T[], at: number, next: T) => list.map((x, i) => (i === at ? next : x));
  const drop = <T,>(list: T[], at: number) => list.filter((_, i) => i !== at);
  const object = $derived((value && typeof value === 'object' ? value : {}) as Record<string, unknown>);
  /** Edited as text. An optional colour is (the picker cannot go back to empty), and an image until its control loads. */
  const typed = $derived(
    /^(text|code|short|plain|url|number)$/.test(field.kind) || (field.kind === 'color' ? field.optional : field.kind === 'image' && !imageField.current),
  );
  $effect(() => {
    if (field.kind === 'image') imageField.load();
  });
  const cols = $derived(columns ?? items.reduce<number>((n, r) => Math.max(n, Array.isArray(r) ? r.length : 0), 1));
  const row = (r: unknown): string[] => Array.from({ length: cols }, (_, c) => (Array.isArray(r) && typeof r[c] === 'string' ? (r[c] as string) : ''));
</script>

{#if typed}
  <TextValue kind={field.kind} {label} {value} {error} {onchange} {variables} />
{:else if field.kind === 'color'}
  <ColorField {label} value={text} {onchange} description={error} />
{:else if field.kind === 'enum'}
  <Select {label} value={text} options={field.options.map((o) => ({ value: o, label: optionLabel(name, o) }))} onchange={onchange} {error} />
{:else if field.kind === 'select'}
  <Select
    {label}
    value={value === undefined || value === '' ? '' : String(value)}
    options={field.options.map((o) => ({ value: String(o.value), label: o.label }))}
    onchange={(v) => onchange(field.options.find((o) => String(o.value) === v)?.value ?? v)}
    {error}
  />
{:else if field.kind === 'image'}
  <imageField.current {field} {label} value={text} {error} {onchange} />
{:else if field.kind === 'object'}
  <Fieldset legend={label}>
    {#each Object.entries(field.fields) as [sub, f] (sub)}
      <FieldEditor
        field={f}
        name={sub}
        value={object[sub]}
        path="{path}.{sub}"
        {labelOf}
        {optionLabel}
        {errorOf}
        {variables}
        {nested}
        onchange={(v) => onchange({ ...object, [sub]: v })}
      />
    {/each}
  </Fieldset>
{:else if field.kind === 'blocks'}
  {@render nested(value, onchange, field.types, label, error)}
{:else if field.kind === 'bool'}
  <Checkbox {label} checked={value === true} onchange={(c) => onchange(c)} />
{:else if field.kind === 'strings'}
  <Fieldset legend={label} {error}>
    {#each items as it, i (i)}
      <div class="ca-field-editor__row">
        <TextField label={t().content.item(i + 1)} value={typeof it === 'string' ? it : ''} oninput={(v) => onchange(set(items, i, v))} error={errorOf(`${path}.${i}`)} />
        <IconButton variant="ghost" tone="neutral" size="sm" aria-label={t().content.removeItem(i + 1)} onclick={() => onchange(drop(items, i))}><X size={16} aria-hidden="true" /></IconButton>
      </div>
    {/each}
    <div><Button variant="outlined" size="sm" onclick={() => onchange([...items, ''])}><Plus size={16} aria-hidden="true" />{t().content.addItem}</Button></div>
  </Fieldset>
{:else if field.kind === 'grid'}
  <Fieldset legend={label}>
    <div class="ca-field-editor__grid" {@attach scrollFocusable()}>
      {#each items as r, ri (ri)}
        <div class="ca-field-editor__gridrow" style:--ca-grid-cols={cols}>
          {#each row(r) as cell, ci (ci)}
            <TextField label={t().content.cell(ri + 1, ci + 1)} hideLabel value={cell} oninput={(v) => onchange(set(items, ri, set(row(r), ci, v)))} error={errorOf(`${path}.${ri}.${ci}`)} />
          {/each}
          <IconButton variant="ghost" tone="neutral" size="sm" aria-label={t().content.removeRow(ri + 1)} onclick={() => onchange(drop(items, ri))}><X size={16} aria-hidden="true" /></IconButton>
        </div>
      {/each}
    </div>
    <div><Button variant="outlined" size="sm" onclick={() => onchange([...items, row([])])}><Plus size={16} aria-hidden="true" />{t().content.addRow}</Button></div>
  </Fieldset>
{:else if field.kind === 'list'}
  {@const subfields = Object.entries(field.item)}
  {@const holds = subfields.some(([, f]) => f.kind === 'blocks')}
  <Fieldset legend={label} {error}>
    {#each items as it, i (i)}
      <div class={['ca-field-editor__item', holds && 'ca-field-editor__item--holds']} role="group" aria-label={t().content.item(i + 1)}>
        <div class="ca-field-editor__fields">
          {#each subfields as [sub, f] (sub)}
            <FieldEditor
              field={f}
              name={sub}
              value={(it as Record<string, unknown>)?.[sub]}
              path="{path}.{i}.{sub}"
              {labelOf}
              {optionLabel}
              {errorOf}
              {variables}
              {nested}
              onchange={(v) => onchange(set(items, i, { ...(it as Record<string, unknown>), [sub]: v }))}
            />
          {/each}
        </div>
        <IconButton variant="ghost" tone="neutral" size="sm" aria-label={t().content.removeItem(i + 1)} onclick={() => onchange(drop(items, i))}><X size={16} aria-hidden="true" /></IconButton>
      </div>
    {/each}
    <div>
      <Button variant="outlined" size="sm" onclick={() => onchange([...items, emptyFields(field.item)])}>
        <Plus size={16} aria-hidden="true" />{t().content.addItem}
      </Button>
    </div>
  </Fieldset>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  .ca-field-editor__row { display: flex; gap: var(--ca-space-1); align-items: flex-end; }
  .ca-field-editor__row > :global(:first-child) { flex: 1; min-width: 0; }
  .ca-field-editor__item {
    display: flex;
    gap: var(--ca-space-1);
    align-items: flex-start;
    padding: var(--ca-space-2);
    border: var(--ca-border-width) solid var(--ca-outline-subtle);
    border-radius: var(--ca-radius-md);
  }
  /* An item that holds blocks (a column) is a surface of its own: the remove button goes above it, not beside. */
  .ca-field-editor__item--holds { flex-direction: column-reverse; align-items: stretch; padding: 0; border: 0; }
  .ca-field-editor__item--holds > :global(:last-child) { align-self: flex-end; }
  .ca-field-editor__fields { display: flex; flex: 1; flex-direction: column; gap: var(--ca-space-2); min-width: 0; }
  .ca-field-editor__grid { display: flex; flex-direction: column; gap: var(--ca-space-1); overflow-x: auto; }
  .ca-field-editor__gridrow {
    display: grid;
    grid-template-columns: repeat(var(--ca-grid-cols), minmax(var(--ca-field-editor-gridrow-column-min, 8rem), 1fr)) auto;
    gap: var(--ca-space-1);
    align-items: center;
  }
}
</style>
