<script lang="ts">
  import '../components/field-ring.css';
  import './step-control.css';
  import './step-list.css';
  import type { HTMLAttributes } from 'svelte/elements';
  import { tick, untrack, type Snippet } from 'svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { stepWizard } from '../i18n/groups/stepWizard.js';
  import { announce } from '../utils/announce.js';
  import { focusTextField } from '../actions/autofocus.js';
  import { isEmptyAnswer } from './step-logic.js';
  import '../components/field-optional.css';
  import { common } from '../i18n/groups/common.js';
  import { blankItem, fieldsFor, openItem, settleDraft, summarizeItem, verifyItem, type StepListFields, type StepListPending } from './step-list-item.js';
  import type { StepListField, StepListHooks, StepListItem } from './step-form.svelte.js';
  const t = useMessages(stepWizard);
  const c = useMessages(common);

  /** What a `fieldInput` snippet gets to build its own control for a `custom` field. */
  export interface StepFieldContext {
    value: string;
    set: (value: string) => void;
    /** The item being typed. */
    draft: StepListItem;
    /** Put on the control: it names the field, links the hint and marks it invalid. */
    attrs: { id: string; 'aria-labelledby': string; 'aria-describedby': string | undefined; 'aria-invalid': 'true' | undefined };
  }

  /**
   * StepList: a step that collects items. A form for one item, then a summary with Change / Remove and "+ Add another
   * item". Enter goes to the next empty field and, with the item complete, adds it. The fields can start with a default
   * value and read their own way in the summary. `settle()` adds or saves the open item before the person leaves.
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'onchange' | 'autofocus' | 'class' | 'aria-labelledby' | 'role'>, StepListHooks {
    /** The fields of one item, or a function of the item being typed. */
    fields: StepListFields;
    /** The control of a `custom` field. */
    fieldInput?: Snippet<[StepListField, StepFieldContext]>;
    /** Under the fields: a price, a hint computed from the item being typed; `set` writes one of its values. */
    draftExtra?: Snippet<[StepListItem, (id: string, value: string) => void]>;
    /** Under each added item. */
    rowExtra?: Snippet<[StepListItem, number]>;
    /** True while `onadd`, `onupdate` or `onremove` runs (bind to lock what is around the list). */
    busy?: boolean;
    /** The items added so far (bindable). */
    items?: StepListItem[];
    onchange?: (items: StepListItem[]) => void;
    /** The item open in the form and not yet added, `null` when there is none (bindable). Pass it back to reopen it. */
    pending?: StepListPending | null;
    labelledby?: string;
    describedby?: string;
    autofocus?: boolean;
    class?: string;
  }

  let {
    fields: defs,
    onadd,
    onupdate,
    onremove,
    fieldInput,
    draftExtra,
    rowExtra,
    busy = $bindable(false),
    items = $bindable([]),
    onchange,
    pending = $bindable(null),
    labelledby,
    describedby,
    autofocus = false,
    class: className = '',
    ...rest
  }: Props = $props();

  const uid = $props.id();
  const fieldId = (f: StepListField) => `${uid}-f-${f.id}`;

  const blank = () => settleDraft(defs, blankItem(fieldsFor(defs, {})));
  const start = untrack(() => pending);
  let draft = $state<StepListItem>(untrack(() => (start ? { ...start.item } : blank())));
  let editing = $state<number | null>(untrack(() => (start?.index != null && start.index < items.length ? start.index : null)));
  let mode = $state<'form' | 'summary'>(untrack(() => (!start && items.length > 0 ? 'summary' : 'form')));
  const fields = $derived(fieldsFor(defs, draft));
  const open = $derived(mode === 'form' ? openItem(draft, editing, items, fields) : null);
  $effect(() => {
    pending = open;
  });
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

  // Items that arrive after mount (loaded from a server) show, unless something is being typed.
  let count = untrack(() => items.length);
  $effect(() => {
    const arrived = count === 0 && items.length > 0;
    count = items.length;
    if (arrived && untrack(() => mode === 'form' && !open && !busy)) mode = 'summary';
  });

  function set(id: string, value: string) {
    draft = settleDraft(defs, { ...draft, [id]: value });
    problem = null;
  }

  /** Runs the app's hook with the list locked: its result, or `false` when it refused (a rejection shows its message). */
  async function run(hook: () => unknown): Promise<unknown> {
    busy = true;
    problem = null;
    try {
      return await hook();
    } catch (e) {
      problem = { id: '', message: e instanceof Error && e.message ? e.message : t().stepWizard.sendFailed };
      return false;
    } finally {
      busy = false;
    }
  }

  /** Adds or saves the item in the form; `false` when a field is not right or the app refused it. */
  function commit(): boolean | Promise<boolean> {
    if (busy) return false;
    problem = verifyItem(draft, fields, t().stepWizard);
    if (problem) {
      const { id } = problem;
      void tick().then(() => focusField(id));
      return false;
    }
    const item = { ...draft };
    const hook = editing === null ? onadd && (() => onadd(item)) : onupdate && (() => onupdate(item, items[editing!]!));
    if (!hook) return store(item);
    return run(hook).then((result) => {
      if (result === false) return false;
      return store(result && typeof result === 'object' ? (result as StepListItem) : item);
    });
  }

  function store(item: StepListItem): true {
    const next = editing === null ? [...items, item] : items.map((it, i) => (i === editing ? item : it));
    items = next;
    onchange?.(next);
    draft = blank();
    editing = null;
    mode = 'summary';
    // Now, not in the effect: a caller that leaves the step at once unmounts the list first.
    pending = null;
    void tick().then(() => summaryHead?.focus({ preventScroll: true }));
    return true;
  }

  /**
   * Call before leaving the list: adds or saves a touched item. `false` when it is incomplete, with the field's
   * message on screen; `true` otherwise, also for an untouched form.
   */
  export function settle(): boolean | Promise<boolean> {
    return !open || commit();
  }

  /** The way out of a half-filled item: back to the list, or to an empty form when there is none. */
  async function discard() {
    draft = blank();
    editing = null;
    problem = null;
    pending = null;
    if (items.length === 0) return focusField(fields[0]?.id);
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
    draft = settleDraft(defs, { ...items[i] });
    editing = i;
    problem = null;
    mode = 'form';
    await tick();
    focusField(fields[0]?.id);
  }

  async function remove(i: number) {
    if (busy) return;
    const item = items[i]!;
    if (onremove && (await run(() => onremove(item))) === false) return;
    const next = items.filter((_, k) => k !== i);
    items = next;
    onchange?.(next);
    announce(t().stepWizard.itemRemoved(i + 1));
    if (next.length === 0) await startNew();
  }

  function onfieldkeydown(e: KeyboardEvent, f: StepListField) {
    if (e.key !== 'Enter' || e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    // A custom control keeps Enter for its own buttons and text areas.
    if (f.type === 'custom' && (e.target as HTMLElement).closest('button, textarea')) return;
    e.preventDefault();
    e.stopPropagation();
    // The next field after this one that still needs an answer, wrapping to the first.
    const at = fields.findIndex((x) => x.id === f.id);
    const order = [...fields.slice(at + 1), ...fields.slice(0, at)];
    const next = order.find((x) => x.required !== false && !x.optional && isEmptyAnswer(draft[x.id] ?? ''));
    if (next) focusField(next.id);
    else void commit();
  }
</script>

<div {...rest} bind:this={root} class="ca-step-list {className}" aria-labelledby={labelledby} aria-describedby={[describedby, rest['aria-describedby']].filter(Boolean).join(' ') || undefined} role="group">
  {#if mode === 'form'}
    <fieldset class="ca-step-list__form" disabled={busy}>
      {#each fields as f (f.id)}
        {@const hintId = f.hint ? `${fieldId(f)}-hint` : undefined}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="ca-step-list__field" onkeydown={f.type === 'custom' ? (e) => onfieldkeydown(e, f) : undefined}>
          <label id="{fieldId(f)}-label" for={fieldId(f)} class="ca-step-list__label">
            {f.label}{#if f.optional}{' '}<span class="ca-field-optional">({c().common.optional})</span>{/if}
          </label>
          {#if f.type === 'custom'}
            {@render fieldInput?.(f, {
              value: draft[f.id] ?? '',
              set: (v) => set(f.id, v),
              draft,
              attrs: {
                id: fieldId(f),
                'aria-labelledby': `${fieldId(f)}-label`,
                'aria-describedby': hintId,
                'aria-invalid': problem?.id === f.id ? 'true' : undefined,
              },
            })}
          {:else if f.type === 'choice'}
            <select
              id={fieldId(f)}
              class="ca-step-list__control ca-x-step-control" data-ca-field-ring={problem?.id === f.id ? 'error' : ''}
              bind:value={() => draft[f.id], (v) => set(f.id, v ?? '')}
              aria-describedby={hintId}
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
              class="ca-step-list__control ca-x-step-control" data-ca-field-ring={problem?.id === f.id ? 'error' : ''}
              type="text"
              inputmode={f.type === 'number' ? 'decimal' : undefined}
              autocomplete="off"
              placeholder={f.placeholder}
              bind:value={() => draft[f.id], (v) => set(f.id, v ?? '')}
              aria-describedby={hintId}
              aria-invalid={problem?.id === f.id ? 'true' : undefined}
              onkeydown={(e) => onfieldkeydown(e, f)}
            />
          {/if}
          {#if f.hint}<p id={hintId} class="ca-step-list__hint">{f.hint}</p>{/if}
        </div>
      {/each}
      {@render draftExtra?.(draft, set)}
      {#if problem}
        <p bind:this={alertEl} class="ca-step-list__error" role="alert">{problem.message}</p>
      {/if}
      <button type="button" class="ca-step-list__btn ca-step-list__btn--primary" onclick={() => void commit()} aria-busy={busy}>
        {editing === null ? t().stepWizard.addItem : t().stepWizard.saveItem}
      </button>
      {#if open || items.length > 0}
        <button type="button" class="ca-step-list__btn" onclick={discard}>{t().stepWizard.discardItem}</button>
      {/if}
    </fieldset>
  {:else}
    <p bind:this={summaryHead} class="ca-step-list__count" tabindex="-1">{t().stepWizard.items(items.length)}</p>
    {#if problem}<p class="ca-step-list__error" role="alert">{problem.message}</p>{/if}
    <ul class="ca-step-list__items">
      {#each items as it, i}
        <li class="ca-step-list__item">
          <span class="ca-step-list__item-text">{summarizeItem(it, fieldsFor(defs, it))}</span>
          <button type="button" class="ca-step-list__btn" aria-label={t().stepWizard.changeItem(i + 1)} disabled={busy} onclick={() => change(i)}>{t().stepWizard.change}</button>
          <button type="button" class="ca-step-list__btn ca-step-list__btn--danger" aria-label={t().stepWizard.removeItem(i + 1)} disabled={busy} onclick={() => remove(i)}>×</button>
          {#if rowExtra}<div class="ca-step-list__item-extra">{@render rowExtra(it, i)}</div>{/if}
        </li>
      {/each}
    </ul>
    <button type="button" class="ca-step-list__btn ca-step-list__btn--add" onclick={startNew}>{t().stepWizard.addAnother}</button>
  {/if}
</div>
