<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { tick, untrack, type Snippet } from 'svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { stepWizard } from '../i18n/groups/stepWizard.js';
  import { focusTextField } from '../actions/autofocus.js';
  import { viewport } from '../stores/viewport.svelte.js';
  import Button from '../components/Button/Button.svelte';
  import ChoiceList from './ChoiceList.svelte';
  import StepSearch, { type StepSearchEntry } from './StepSearch.svelte';
  import StepList, { type StepFieldContext } from './StepList.svelte';
  import { heldItems } from './step-list-item.js';
  import '../components/field-ring.css';
  import '../components/field-optional.css';
  import { common } from '../i18n/groups/common.js';
  import { maskAnswer, showAnswer } from './step-answer.js';
  import type { StepDef, StepForm, StepListField, StepListItem } from './step-form.svelte.js';
  const t = useMessages(stepWizard);
  const c = useMessages(common);

  /** What a `customInput` snippet gets to build its own field for a `custom` step. */
  export interface StepInputContext {
    value: unknown;
    /** Stores the answer. */
    set: (value: unknown) => void;
    /** Stores the answer and goes on to the next step. */
    pick: (value: unknown) => void;
    /** Put on the control: it names the field, links the message and the hint, and marks it invalid. */
    attrs: { id: string; 'aria-labelledby': string; 'aria-describedby': string | undefined; 'aria-invalid': 'true' | undefined };
  }

  /**
   * StepWizard: one question per screen. The question is large with its plain-language hint, the answer is one
   * field, the answers so far are chips above (tap one to go back), and the footer stays put: Back on the left,
   * Continue on the right, never disabled (a missing answer is explained, not blocked). Enter continues from a
   * one-line field, Ctrl/Cmd+Enter from a text area; Backspace and Esc never leave the step. At the end a
   * review lists every answer with Change, and a tap, or a digit, reopens a step.
   *
   * The state is a `createStepForm(...)` you pass as `form`.
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'autofocus' | 'class'> {
    form: StepForm;
    /** Label of the button on the review. */
    submitLabel?: string;
    /** The field of a `custom` step. */
    customInput?: Snippet<[StepDef, StepInputContext]>;
    /** The control of a `custom` field of a `list` step. */
    fieldInput?: Snippet<[StepListField, StepFieldContext]>;
    /** Under the fields of a `list` step's item form. */
    draftExtra?: Snippet<[StepListItem, (id: string, value: string) => void]>;
    /** Under each item of a `list` step. */
    rowExtra?: Snippet<[StepListItem, number]>;
    /** On the review, below the answers: totals, a warning. It gets `form.answers`. */
    reviewExtra?: Snippet<[Record<string, unknown>]>;
    /** Above the chips: a title, a progress note, a close button. */
    headerExtra?: Snippet;
    /** Focus the first question when the wizard mounts. Off, the first screen never takes focus from the page; the next ones always do. @default false */
    autofocus?: boolean;
    /** The step grows to fill the screen (a text area, a list), instead of sitting centered. */
    fillParent?: boolean;
    /** A short step starts at the top instead of the middle. */
    topAligned?: boolean;
    class?: string;
  }

  let {
    form,
    submitLabel,
    customInput,
    fieldInput,
    draftExtra,
    rowExtra,
    headerExtra,
    reviewExtra,
    autofocus = false,
    fillParent = false,
    topAligned = false,
    class: className = '',
    ...rest
  }: Props = $props();

  const uid = $props.id();
  const labelId = `${uid}-q`;
  const hintId = `${uid}-hint`;
  const errId = `${uid}-err`;
  const fieldId = `${uid}-field`;

  const step = $derived(form.current);
  const reviewing = $derived(form.isReviewing);
  const problem = $derived(reviewing ? undefined : form.stepError);
  const answered = $derived(form.steps.slice(0, reviewing ? 0 : form.index));
  const describedby = $derived([step?.hint ? hintId : '', problem ? errId : ''].filter(Boolean).join(' ') || undefined);

  let title = $state<HTMLElement | null>(null);
  let control = $state<HTMLInputElement | HTMLTextAreaElement | null>(null);
  let reviewEl = $state<HTMLElement | null>(null);
  let list = $state<ReturnType<typeof StepList> | null>(null);
  /** A list hook is running: nothing leaves the step. */
  let busy = $state(false);
  let seen = false;
  /** True once a new step may take focus: after the first move, or from the start with `autofocus`. */
  let moved = $state(untrack(() => autofocus));

  /** Choice steps are `{#key}`ed by id, so their list starts fresh; this puts focus on the new step's field. */
  const moves = $derived(`${step?.id}:${form.isReviewing}`);
  $effect(() => {
    void moves;
    const initial = !seen;
    seen = true;
    if (initial && !autofocus) return;
    moved = true;
    void tick().then(() => {
      if (reviewing) reviewEl?.focus({ preventScroll: true });
      else if (control) focusTextField(control);
      else if (!step || step.kind === 'custom') title?.focus({ preventScroll: true });
    });
  });
  // A message appears: put the person on the field it is about.
  $effect(() => {
    if (problem && control) control.focus({ preventScroll: true });
  });

  // The footer stays above the keyboard: the height follows the visual viewport without the app wiring anything.
  // Never torn down, like the other users: the tracker is one and shared with modal layers.
  $effect(() => void viewport.init());

  const show = (s: StepDef, value: unknown) => showAnswer(s, value, t().stepWizard);

  /** Continue: an open list item goes in first, and an incomplete one keeps the step. */
  function onwards() {
    const settled = list?.settle();
    if (settled instanceof Promise) void settled.then((ok) => { if (ok) void form.advance(); });
    else if (settled !== false) void form.advance();
  }

  function oninput(e: Event) {
    if (!step) return;
    const el = e.currentTarget as HTMLInputElement | HTMLTextAreaElement;
    const next = maskAnswer(step, el.value);
    if (next !== el.value) el.value = next;
    form.setValue(step.id, next);
  }

  /** Enter continues from a one-line field; in a text area it is a line break and Ctrl/Cmd+Enter continues. */
  function onfieldkeydown(e: KeyboardEvent) {
    if (e.key !== 'Enter' || e.isComposing || e.shiftKey || e.altKey) return;
    const multiline = step?.kind === 'textarea';
    if (multiline !== (e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    void form.advance();
  }

  function pick(value: unknown) {
    if (!step) return;
    form.setValue(step.id, value);
    void form.advance();
  }

  /** 1-9 on the review reopen that step. */
  function onreviewkeydown(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    if (/^[1-9]$/.test(e.key) && (e.target as HTMLElement).closest('input, textarea, select') === null) {
      e.preventDefault();
      form.goTo(Number(e.key) - 1);
    } else if (e.key === 'Enter' && e.target === reviewEl) {
      e.preventDefault();
      void form.advance();
    }
  }

  const hints = $derived.by(() => {
    const m = t().stepWizard;
    if (reviewing) return [m.hintReview];
    switch (step?.kind) {
      case 'choice':
        return [m.hintChoice, ...(step.options && step.options.length > 8 ? [m.hintFilter] : [])];
      case 'search':
        return [m.hintSearch];
      case 'list':
        return [m.hintList];
      case 'textarea':
        return [m.hintTextarea];
      case 'custom':
        return [];
      default:
        return [m.hintEnter];
    }
  });

  const listFields = $derived.by(() => {
    const fields = step?.kind === 'list' ? (step.fields ?? []) : [];
    if (typeof fields !== 'function') return fields;
    const answers = form.answers;
    return (draft: StepListItem) => fields(answers, draft);
  });
  const inputMode = $derived(step?.kind === 'number' ? 'decimal' : step?.kind === 'date' || step?.kind === 'time' ? 'numeric' : undefined);
  const placeholder = $derived(
    step?.placeholder ?? (step?.kind === 'date' ? t().stepWizard.datePlaceholder : step?.kind === 'time' ? t().stepWizard.timePlaceholder : undefined)
  );
</script>

<div {...rest} class={['ca-step-wizard', className, { 'ca-step-wizard--fill': fillParent, 'ca-step-wizard--top': topAligned }]} data-reviewing={reviewing ? '' : undefined}>
  <div class="ca-step-wizard__body">
    <div class="ca-step-wizard__inner">
      {#if headerExtra}{@render headerExtra()}{/if}

      {#if reviewing}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
        <section bind:this={reviewEl} class="ca-step-wizard__review" tabindex="-1" aria-labelledby={labelId} onkeydown={onreviewkeydown}>
          <h2 id={labelId} class="ca-step-wizard__question">{t().stepWizard.reviewTitle}</h2>
          <ol class="ca-step-wizard__rows">
            {#each form.steps as s, i (s.id)}
              {@const empty = show(s, form.values[s.id]) === t().stepWizard.empty}
              <li class="ca-step-wizard__row">
                <span class="ca-step-wizard__row-label">{s.label}</span>
                <span class="ca-step-wizard__row-value" data-empty={empty ? '' : undefined}>{show(s, form.values[s.id])}</span>
                <button type="button" class="ca-step-wizard__change" aria-label={t().stepWizard.changeStep(i + 1, s.label)} onclick={() => form.goTo(i)}>
                  <span aria-hidden="true">{i + 1}</span> {t().stepWizard.change}
                </button>
              </li>
            {/each}
          </ol>
          {@render reviewExtra?.(form.answers)}
          {#if form.submitError}<p class="ca-step-wizard__error" role="alert">{form.submitError}</p>{/if}
        </section>
      {:else if step}
        {#key step.id}
          {#if answered.length > 0}
            <nav class="ca-step-wizard__chips" aria-label={t().stepWizard.answers}>
              {#each answered as s, i (s.id)}
                {@const v = show(s, form.values[s.id])}
                <button type="button" class="ca-step-wizard__chip" aria-label={t().stepWizard.goToStep(s.label, v)} disabled={busy} onclick={() => form.goTo(i)}>
                  <span class="ca-step-wizard__chip-label">{s.label}</span>
                  <span class="ca-step-wizard__chip-value">{v}</span>
                </button>
              {/each}
            </nav>
          {/if}
          <p class="ca-step-wizard__progress">{t().stepWizard.progress(form.index + 1, form.steps.length)}</p>
          <h2 bind:this={title} id={labelId} class="ca-step-wizard__question" tabindex="-1">
            {#if step.kind === 'text' || step.kind === 'textarea' || step.kind === 'number' || step.kind === 'date' || step.kind === 'time'}
              <label for={fieldId}>{step.label}</label>
            {:else}
              {step.label}
            {/if}
            {#if step.optional}{' '}<span class="ca-field-optional">({c().common.optional})</span>{/if}
          </h2>
          {#if step.hint}<p id={hintId} class="ca-step-wizard__hint">{step.hint}</p>{/if}

          <div class="ca-step-wizard__field">
            {#if step.kind === 'textarea'}
              <textarea
                bind:this={control}
                id={fieldId}
                class="ca-step-wizard__input ca-step-wizard__input--area" data-ca-field-ring={problem ? 'error' : ''}
                rows="4"
                value={String(form.values[step.id] ?? '')}
                {placeholder}
                aria-describedby={describedby}
                aria-invalid={problem ? 'true' : undefined}
                {oninput}
                onkeydown={onfieldkeydown}
              ></textarea>
            {:else if step.kind === 'text' || step.kind === 'number' || step.kind === 'date' || step.kind === 'time'}
              <input
                bind:this={control}
                id={fieldId}
                type="text"
                class="ca-step-wizard__input" data-ca-field-ring={problem ? 'error' : ''}
                inputmode={inputMode}
                autocomplete="off"
                value={String(form.values[step.id] ?? '')}
                {placeholder}
                aria-describedby={describedby}
                aria-invalid={problem ? 'true' : undefined}
                {oninput}
                onkeydown={onfieldkeydown}
              />
            {:else if step.kind === 'choice'}
              <ChoiceList
                options={step.options ?? []}
                value={String(form.values[step.id] ?? '')}
                labelledby={labelId}
                {describedby}
                invalid={!!problem}
                autofocus={moved}
                onpick={pick}
              />
            {:else if step.kind === 'search' && step.search}
              <StepSearch
                search={step.search}
                value={(form.values[step.id] as StepSearchEntry | null) ?? null}
                labelledby={labelId}
                {describedby}
                invalid={!!problem}
                {placeholder}
                autofocus={moved}
                onselect={pick}
              />
            {:else if step.kind === 'list'}
              <StepList
                bind:this={list}
                bind:busy
                onadd={step.onadd}
                onupdate={step.onupdate}
                onremove={step.onremove}
                {fieldInput}
                {draftExtra}
                {rowExtra}
                bind:pending={() => heldItems(form.values).get(step.id) ?? null, (p) => heldItems(form.values).set(step.id, p)}
                fields={listFields}
                items={(form.values[step.id] as StepListItem[]) ?? []}
                labelledby={labelId}
                {describedby}
                autofocus={moved}
                onchange={(items) => form.setValue(step.id, items)}
              />
            {:else if step.kind === 'custom' && customInput}
              {@render customInput(step, {
                value: form.values[step.id],
                set: (v) => form.setValue(step.id, v),
                pick,
                attrs: { id: fieldId, 'aria-labelledby': labelId, 'aria-describedby': describedby, 'aria-invalid': problem ? 'true' : undefined },
              })}
            {/if}
            {#if problem}<p id={errId} class="ca-step-wizard__error" role="alert">{problem}</p>{/if}
          </div>
        {/key}
      {/if}
    </div>
  </div>

  <footer class="ca-step-wizard__footer">
    {#if hints.length > 0}
      <p class="ca-step-wizard__hints">{hints.join(' · ')}</p>
    {/if}
    <div class="ca-step-wizard__actions">
      {#if reviewing || form.index > 0}
        <Button variant="outlined" size="lg" disabled={busy || form.leaving} onclick={() => form.back()}>{t().stepWizard.back}</Button>
      {:else}
        <span></span>
      {/if}
      <Button size="lg" loading={form.submitting || form.leaving || busy} onclick={onwards}>
        {reviewing ? (submitLabel ?? t().stepWizard.submit) : t().stepWizard.continue}
      </Button>
    </div>
  </footer>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* The screen is a column: the body scrolls inside, the footer never leaves (nor does it under the keyboard,
       which shrinks --ca-app-h). */
    .ca-step-wizard {
      display: flex;
      flex-direction: column;
      height: var(--ca-step-wizard-height, var(--ca-app-h, var(--ca-vh)));
      min-height: 0;
      box-sizing: border-box;
      color: var(--ca-text-primary);
    }
    .ca-step-wizard__body {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior: contain;
      display: flex;
      flex-direction: column;
      /* Short content sits in the middle; auto margins keep long content scrollable from its top. */
    }
    .ca-step-wizard__inner {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-3);
      width: min(100%, var(--ca-step-wizard-width, 40rem));
      margin: auto;
      padding: var(--ca-space-4);
      box-sizing: border-box;
    }
    .ca-step-wizard--top .ca-step-wizard__inner { margin-block: 0 auto; }
    .ca-step-wizard--fill .ca-step-wizard__inner { flex: 1; align-self: stretch; margin-block: 0; }
    .ca-step-wizard--fill .ca-step-wizard__field { flex: 1; }
    .ca-step-wizard--fill .ca-step-wizard__input--area { height: 100%; resize: none; }

    .ca-step-wizard__chips {
      display: flex;
      flex-wrap: wrap;
      gap: var(--ca-space-1-5);
    }
    .ca-step-wizard__chip {
      display: inline-flex;
      align-items: baseline;
      gap: var(--ca-space-1-5);
      max-width: 100%;
      min-height: var(--ca-touch-target);
      padding: 0 var(--ca-space-3);
      border-radius: var(--ca-radius-pill);
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      background: var(--ca-surface-raised, var(--ca-field-bg));
      color: var(--ca-text-primary);
      font: inherit;
      font-size: var(--ca-font-size-caption);
      align-items: center;
      cursor: pointer;
    }
    .ca-step-wizard__chip:hover { background: var(--ca-action-hover); }
    .ca-step-wizard__chip-label { flex: none; color: var(--ca-text-secondary); }
    .ca-step-wizard__chip-value {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .ca-step-wizard__progress {
      margin: 0;
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
    }
    .ca-step-wizard__question {
      margin: 0;
      font-family: var(--ca-font-display);
      font-size: var(--ca-font-size-h4);
      font-weight: var(--ca-font-weight-heading);
      line-height: var(--ca-line-height-tight);
      overflow-wrap: anywhere;
    }
    .ca-step-wizard__hint {
      margin: 0;
      font-size: var(--ca-font-size-body1);
      color: var(--ca-text-secondary);
    }
    .ca-step-wizard__field {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-2);
      min-width: 0;
    }
    .ca-step-wizard__input {
      width: 100%;
      box-sizing: border-box;
      min-height: var(--ca-touch-target);
      padding: var(--ca-space-2) var(--ca-space-3);
      border-radius: var(--ca-field-radius, var(--ca-radius-control));
      color: var(--ca-text-primary);
      font: inherit;
      font-size: max(var(--ca-input-font-floor), var(--ca-font-size-h5));
    }
    .ca-step-wizard__error {
      margin: 0;
      color: var(--ca-semantic-error);
      font-size: var(--ca-font-size-body2);
    }

    .ca-step-wizard__rows {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-2);
    }
    .ca-step-wizard__review { display: flex; flex-direction: column; gap: var(--ca-space-3); }
    .ca-step-wizard__row {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: var(--ca-space-0-5) var(--ca-space-3);
      align-items: center;
      padding: var(--ca-space-2) var(--ca-space-3);
      border-radius: var(--ca-radius-md);
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
    }
    .ca-step-wizard__row-label {
      grid-column: 1;
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
    }
    .ca-step-wizard__row-value {
      grid-column: 1;
      overflow-wrap: anywhere;
      font-size: var(--ca-font-size-body1);
    }
    .ca-step-wizard__row-value[data-empty] { color: var(--ca-text-secondary); }
    .ca-step-wizard__change {
      grid-column: 2;
      grid-row: 1 / span 2;
      min-height: var(--ca-touch-target);
      padding: 0 var(--ca-space-3);
      border: 0;
      background: transparent;
      color: var(--ca-brand-text);
      font: inherit;
      font-size: var(--ca-font-size-body2);
      cursor: pointer;
    }

    .ca-step-wizard__footer {
      flex: none;
      padding: var(--ca-space-3) var(--ca-space-4) calc(var(--ca-space-3) + var(--ca-safe-bottom, 0px));
      border-top: var(--ca-border-width) solid var(--ca-outline-subtle);
      background: var(--ca-surface-floating, var(--ca-surface-overlay));
    }
    .ca-step-wizard__hints {
      margin: 0 auto var(--ca-space-2);
      width: min(100%, var(--ca-step-wizard-width, 40rem));
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
      text-align: center;
    }
    /* Keyboard hints are for a keyboard: not on a touch screen. */
    @media (pointer: coarse) {
      .ca-step-wizard__hints { display: none; }
    }
    .ca-step-wizard__actions {
      display: flex;
      justify-content: space-between;
      gap: var(--ca-space-3);
      width: min(100%, var(--ca-step-wizard-width, 40rem));
      margin: 0 auto;
    }
}
</style>
