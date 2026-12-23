<script lang="ts">
  // The form of one `StepList` item. Internal: rendered by `StepList`, which owns the draft and adds it.
  import '../components/field-ring.css';
  import './step-control.css';
  import '../components/field-optional.css';
  import type { Snippet } from 'svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { stepWizard } from '../i18n/groups/stepWizard.js';
  import { common } from '../i18n/groups/common.js';
  import { focusTextField } from '../actions/autofocus.js';
  import { isEmptyAnswer } from './step-logic.js';
  import type { StepFieldContext } from './step-list-item.js';
  import type { StepListField, StepListItem } from './step-form.svelte.js';
  const t = useMessages(stepWizard);
  const c = useMessages(common);

  interface Props {
    /** Prefix of the field ids: `StepList` finds a field by it. */
    uid: string;
    fields: readonly StepListField[];
    draft: StepListItem;
    problem: { id: string; message: string } | null;
    busy: boolean;
    /** An added item is being changed, not a new one typed. */
    saving: boolean;
    discardable: boolean;
    fieldInput?: Snippet<[StepListField, StepFieldContext]>;
    draftExtra?: Snippet<[StepListItem, (id: string, value: string) => void]>;
    set: (id: string, value: string) => void;
    commit: () => void;
    discard: () => void;
  }

  let { uid, fields, draft, problem, busy, saving, discardable, fieldInput, draftExtra, set, commit, discard }: Props = $props();

  const fieldId = (f: StepListField) => `${uid}-f-${f.id}`;
  let root = $state<HTMLElement | null>(null);
  export function focusField(id: string | undefined) {
    if (!id) return;
    const el = root?.querySelector<HTMLElement>(`#${CSS.escape(`${uid}-f-${id}`)}`);
    if (el instanceof HTMLInputElement) focusTextField(el);
    else el?.focus({ preventScroll: true });
  }

  let alertEl = $state<HTMLElement | null>(null);
  $effect(() => {
    if (problem && alertEl) alertEl.scrollIntoView({ block: 'nearest' });
  });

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
    else commit();
  }
</script>

<fieldset bind:this={root} class="ca-step-list__form" disabled={busy}>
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
  <button type="button" class="ca-step-list__btn ca-step-list__btn--primary" onclick={commit} aria-busy={busy}>
    {saving ? t().stepWizard.saveItem : t().stepWizard.addItem}
  </button>
  {#if discardable}
    <button type="button" class="ca-step-list__btn" onclick={discard}>{t().stepWizard.discardItem}</button>
  {/if}
</fieldset>
