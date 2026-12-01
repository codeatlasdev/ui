<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { tick, untrack } from 'svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { stepWizard } from '../i18n/groups/stepWizard.js';
  import { announce } from '../utils/announce.js';
  import { focusTextField } from '../actions/autofocus.js';
  import { isEmptyAnswer, parseDecimalBR } from './step-logic.js';
  import type { StepListField } from './step-form.svelte.js';
  const t = useMessages(stepWizard);

  /** One item of the list: a value per field id. */
  export type StepListItem = Record<string, string>;

  /**
   * StepList: a step that collects items. A form for one item, then a summary with Change / Remove and
   * "+ Add another item". Enter goes to the next empty field and, with the item complete, adds it. The fields
   * can start with a default value and read their own way in the summary. A message about a field is a
   * `role="alert"` that scrolls into view.
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'onchange' | 'autofocus' | 'class' | 'aria-labelledby' | 'role'> {
    fields: readonly StepListField[];
    /** The items added so far (bindable). */
    items?: StepListItem[];
    onchange?: (items: StepListItem[]) => void;
    labelledby?: string;
    describedby?: string;
    autofocus?: boolean;
    class?: string;
  }

  let {
    fields,
    items = $bindable([]),
    onchange,
    labelledby,
    describedby,
    autofocus = false,
    class: className = '',
    ...rest
  }: Props = $props();

  const uid = $props.id();
  const fieldId = (f: StepListField) => `${uid}-f-${f.id}`;

  const blank = (): StepListItem => Object.fromEntries(fields.map((f) => [f.id, f.default ?? '']));
  let draft = $state<StepListItem>(untrack(blank));
  let editing = $state<number | null>(null);
  let mode = $state<'form' | 'summary'>(untrack(() => (items.length > 0 ? 'summary' : 'form')));
  let problem = $state<{ id: string; message: string } | null>(null);
  let alertEl = $state<HTMLElement | null>(null);
  let summaryHead = $state<HTMLElement | null>(null);
  let root = $state<HTMLElement | null>(null);

  $effect(() => {
    if (problem && alertEl) alertEl.scrollIntoView({ block: 'nearest' });
  });
  $effect(() => {
    if (autofocus && mode === 'form') focusField(fields[0]?.id);
  });

  function focusField(id: string | undefined) {
    if (!id) return;
    const el = root?.querySelector<HTMLElement>(`#${CSS.escape(`${uid}-f-${id}`)}`);
    if (el instanceof HTMLInputElement) focusTextField(el);
    else el?.focus({ preventScroll: true });
  }

  /** The message for the first field that is not right, or `null`. */
  function verify(): { id: string; message: string } | null {
    for (const f of fields) {
      const v = draft[f.id] ?? '';
      if (isEmptyAnswer(v)) {
        if (f.required === false) continue;
        return { id: f.id, message: `${f.label}: ${t().stepWizard.required}` };
      }
      if (f.type === 'number' && Number.isNaN(parseDecimalBR(v))) {
        return { id: f.id, message: `${f.label}: ${t().stepWizard.invalidNumber}` };
      }
    }
    return null;
  }

  async function commit() {
    const bad = verify();
    problem = bad;
    if (bad) {
      await tick();
      return focusField(bad.id);
    }
    const next = editing === null ? [...items, { ...draft }] : items.map((it, i) => (i === editing ? { ...draft } : it));
    items = next;
    onchange?.(next);
    draft = blank();
    editing = null;
    mode = 'summary';
    await tick();
    summaryHead?.focus({ preventScroll: true });
  }

  async function startNew() {
    draft = blank();
    editing = null;
    problem = null;
    mode = 'form';
    await tick();
    focusField(fields[0]?.id);
  }

  async function change(i: number) {
    draft = { ...items[i] };
    editing = i;
    problem = null;
    mode = 'form';
    await tick();
    focusField(fields[0]?.id);
  }

  async function remove(i: number) {
    const next = items.filter((_, k) => k !== i);
    items = next;
    onchange?.(next);
    announce(t().stepWizard.itemRemoved(i + 1));
    if (next.length === 0) await startNew();
  }

  function onfieldkeydown(e: KeyboardEvent, f: StepListField) {
    if (e.key !== 'Enter' || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    e.stopPropagation();
    // The next field after this one that still needs an answer, wrapping to the first.
    const at = fields.indexOf(f);
    const order = [...fields.slice(at + 1), ...fields.slice(0, at)];
    const open = order.find((x) => x.required !== false && isEmptyAnswer(draft[x.id] ?? ''));
    if (open) focusField(open.id);
    else void commit();
  }

  function summarize(it: StepListItem): string {
    return fields
      .map((f) => {
        const v = it[f.id] ?? '';
        if (isEmptyAnswer(v)) return '';
        if (f.summary) return f.summary(v);
        return f.type === 'choice' ? (f.options?.find((o) => o.value === v)?.label ?? v) : v;
      })
      .filter(Boolean)
      .join(' · ');
  }
</script>

<div {...rest} bind:this={root} class="ca-step-list {className}" aria-labelledby={labelledby} aria-describedby={[describedby, rest['aria-describedby']].filter(Boolean).join(' ') || undefined} role="group">
  {#if mode === 'form'}
    <div class="ca-step-list__form">
      {#each fields as f (f.id)}
        <div class="ca-step-list__field">
          <label for={fieldId(f)} class="ca-step-list__label">{f.label}</label>
          {#if f.type === 'choice'}
            <select
              id={fieldId(f)}
              class="ca-step-list__control"
              bind:value={draft[f.id]}
              aria-invalid={problem?.id === f.id ? 'true' : undefined}
              onkeydown={(e) => onfieldkeydown(e, f)}
            >
              <option value="" disabled>{f.placeholder ?? ''}</option>
              {#each f.options ?? [] as o (o.value)}
                <option value={o.value} disabled={o.unavailable}>{o.label}</option>
              {/each}
            </select>
          {:else}
            <input
              id={fieldId(f)}
              class="ca-step-list__control"
              type="text"
              inputmode={f.type === 'number' ? 'decimal' : undefined}
              autocomplete="off"
              placeholder={f.placeholder}
              bind:value={draft[f.id]}
              aria-invalid={problem?.id === f.id ? 'true' : undefined}
              onkeydown={(e) => onfieldkeydown(e, f)}
            />
          {/if}
        </div>
      {/each}
      {#if problem}
        <p bind:this={alertEl} class="ca-step-list__error" role="alert">{problem.message}</p>
      {/if}
      <button type="button" class="ca-step-list__btn ca-step-list__btn--primary" onclick={commit}>
        {editing === null ? t().stepWizard.addItem : t().stepWizard.saveItem}
      </button>
    </div>
  {:else}
    <p bind:this={summaryHead} class="ca-step-list__count" tabindex="-1">{t().stepWizard.items(items.length)}</p>
    <ul class="ca-step-list__items">
      {#each items as it, i}
        <li class="ca-step-list__item">
          <span class="ca-step-list__item-text">{summarize(it)}</span>
          <button type="button" class="ca-step-list__btn" aria-label={t().stepWizard.changeItem(i + 1)} onclick={() => change(i)}>{t().stepWizard.change}</button>
          <button type="button" class="ca-step-list__btn ca-step-list__btn--danger" aria-label={t().stepWizard.removeItem(i + 1)} onclick={() => remove(i)}>×</button>
        </li>
      {/each}
    </ul>
    <button type="button" class="ca-step-list__btn ca-step-list__btn--add" onclick={startNew}>{t().stepWizard.addAnother}</button>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-step-list {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-3);
      min-width: 0;
    }
    .ca-step-list__form {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-3);
    }
    .ca-step-list__field {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-1);
    }
    .ca-step-list__label {
      font-size: var(--ca-font-size-label);
      font-weight: var(--ca-font-weight-medium);
      color: var(--ca-text-primary);
    }
    .ca-step-list__control {
      width: 100%;
      box-sizing: border-box;
      min-height: var(--ca-touch-target);
      padding: 0 var(--ca-space-3);
      border-radius: var(--ca-field-radius, var(--ca-radius-control));
      border: var(--ca-field-border-width, var(--ca-border-width)) solid var(--ca-field-border-color);
      background: var(--ca-field-bg);
      color: var(--ca-text-primary);
      font: inherit;
      font-size: var(--ca-input-font-size);
    }
    .ca-step-list__control[aria-invalid="true"] { border-color: var(--ca-semantic-error); }
    .ca-step-list__error {
      margin: 0;
      color: var(--ca-semantic-error);
      font-size: var(--ca-font-size-body2);
    }
    .ca-step-list__count {
      margin: 0;
      font-size: var(--ca-font-size-label);
      color: var(--ca-text-secondary);
    }
    .ca-step-list__items {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-2);
    }
    .ca-step-list__item {
      display: flex;
      align-items: center;
      gap: var(--ca-space-2);
      min-height: var(--ca-touch-target);
      padding: var(--ca-space-1) var(--ca-space-3);
      border-radius: var(--ca-radius-md);
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      background: var(--ca-surface-raised, var(--ca-field-bg));
    }
    .ca-step-list__item-text {
      flex: 1;
      min-width: 0;
      overflow-wrap: anywhere;
      color: var(--ca-text-primary);
    }
    .ca-step-list__btn {
      flex: none;
      min-height: var(--ca-touch-target);
      min-width: var(--ca-touch-target);
      padding: 0 var(--ca-space-3);
      border: var(--ca-border-width) solid var(--ca-outline-default);
      border-radius: var(--ca-radius-md);
      background: transparent;
      color: var(--ca-text-primary);
      font: inherit;
      font-size: var(--ca-font-size-body2);
      cursor: pointer;
    }
    .ca-step-list__btn:hover { background: var(--ca-action-hover); }
    .ca-step-list__btn--primary {
      background: var(--ca-brand-fill);
      border-color: var(--ca-brand-fill);
      color: var(--ca-brand-contrast);
    }
    .ca-step-list__btn--danger { color: var(--ca-semantic-error); }
    .ca-step-list__btn--add {
      border-style: dashed;
      color: var(--ca-brand-text);
    }
}
</style>
