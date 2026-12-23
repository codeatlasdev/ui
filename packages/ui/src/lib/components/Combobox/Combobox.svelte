<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { untrack, type Snippet } from 'svelte';
  import { focusTextField, primeKeyboard } from '../../actions/autofocus.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { combobox } from '../../i18n/groups/combobox.js';
  import { uid, valueTriggerName } from '../../utils/index.js';
  import { fieldBox } from '../../utils/field-box.js';
  import { fieldWidth, type FieldWidth } from '../../utils/field-width.js';
  import type { FieldVariant } from '../../theme/field-tokens.js';
  import '../field-variant.css';
  import { createListbox } from '../../primitives/index.js';
  import FloatingLayer from '../Popover/FloatingLayer.svelte';
  import Sheet from '../Sheet/Sheet.svelte';
  import { ChevronDown, Check } from '@lucide/svelte';
  import Highlight from '../Highlight/Highlight.svelte';
  import Chip from '../Chip/Chip.svelte';
  import { fold, rankMatches, splitMatch } from './match.js';
  import { commitTags } from './tags.js';
  import { common } from '../../i18n/groups/common.js';
  import '../field-optional.css';
  import '../field-ring.css';
  import '../validity-proxy.css';
  import './combobox-modes.css';
  import OptionContent from '../OptionContent.svelte';
  const t = useMessages(combobox, common);

  export interface ComboboxOption {
    value: string;
    label: string;
    /** A second line under the label, read with the option. */
    description?: string;
    disabled?: boolean;
    /** Section header this option sits under. Consecutive visible options with the same `group` share one `role="group"`; a group with no match for the query is hidden with its header. Options without one render ungrouped. */
    group?: string;
  }

  /** What `loadOptions` gets: the abort signal of its request and how many options are already loaded (the offset of the next page). */
  export interface ComboboxLoadContext {
    signal: AbortSignal;
    offset: number;
  }
  /** A page of options. `total` is how many exist for the query: with it the list says "Showing N of M" and asks for the next page on scroll. */
  export interface ComboboxPage {
    options: ComboboxOption[];
    total?: number;
  }

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'placeholder' | 'class' | 'onchange'> {
    /** When `true`, `value` is `string[]` and the list stays open after each pick. */
    multiple?:          boolean;
    value?:             string | string[];
    options:            ComboboxOption[];
    placeholder?:       string;
    searchPlaceholder?: string;
    disabled?:          boolean;
    label?:             string;
    /** Keeps `label` for assistive tech only (`.ca-sr-only`), for a field in a toolbar, table or grid that already shows its name. */
    hideLabel?:         boolean;
    /** `full` (default) fills the row; `auto` and `fit` size to the content; any CSS length sets the width. Written to `--ca-field-width`, so a `Toolbar` sets it for every field inside. */
    width?:               FieldWidth;
    /** Accessible name when there is no visible `label`. */
    ariaLabel?:         string;
    class?:             string;
    error?:             string;
    description?:       string;
    required?:          boolean;
    /** Shows "(optional)" after the label, as text in the accessible name (ignored with `required`, #1215). */
    optional?:          boolean;
    /** Draws the inside of each option row instead of the label and `description`; typeahead, filtering and the trigger still use `label`. */
    option?:            Snippet<[{ option: ComboboxOption; selected: boolean }]>;
    size?:              'sm' | 'md' | 'lg';
    /** How the field is drawn: `outlined` (the whole outline), `filled` (a tint) or `underline` (one line). Default: the theme's (`components.field.variant`), else the surface style's own. */
    variant?:              FieldVariant;
    emptyText?:         string;
    onchange?:          (value: string | string[]) => void;
    /** Called when a new tag is created via `creatable`. Receives the new value string. */
    oncreate?:          (value: string) => void;
    /** Show a "Create …" option when the query doesn't match any existing option exactly. */
    creatable?:         boolean;
    /** `multiple` + `creatable`: typing or pasting one of these (`[',']`) adds the text before it, like choosing "Create". */
    createSeparators?:  string[];
    /**
     * Refuses a new tag before it is added: return the message to show (the typed text stays for a fix);
     * `undefined` accepts it. A tag already in the value is always refused ("Already added", #1214).
     */
    validateCreate?:    (value: string) => string | undefined;
    /** `multiple`: at most this many values; a pick or a new tag past it is refused with the limit (#1214). */
    max?:               number;
    /** Multiple mode: show "N selected" in the trigger instead of the placeholder. Default `false` (the chips already list the selection). */
    showCount?:         boolean;
    /**
     * Gets the options from your server for the typed text (the list is then the server's answer, not filtered here).
     * Called when the list opens and, after `debounce`, when the text changes; a request that is replaced is aborted
     * and its answer is never shown. Return the options, or `{ options, total }` to page: the list shows "Showing N of M"
     * and calls again with `offset` as it nears its end (scroll, or arrowing to the last option). A rejection shows an
     * alert with "Try again". `options` is ignored.
     */
    loadOptions?:       (query: string, context: ComboboxLoadContext) => Promise<ComboboxOption[] | ComboboxPage>;
    /** `loadOptions`: milliseconds to wait after the last keystroke before asking. @default 200 */
    debounce?:          number;
    /** `loadOptions`: fewer characters than this asks nothing and shows "Type at least N characters". @default 0 */
    minChars?:          number;
    /** Renders only the rows in view (a list of thousands). Rows have one fixed height and `group` headers are not drawn. @default false */
    virtualize?:        boolean;
    /** `'coarse'`: on a touch screen (`pointer: coarse`) the list opens in a full-width `Sheet` with the field focused and 44px rows, instead of a popover. @default false */
    sheet?:             false | 'coarse';
    /**
     * The list stays on the page, under its search field: no trigger and no popover (a long catalogue beside its
     * result, a full step on a phone). Same keys, groups, `option` and `virtualize`. Size the list with
     * `--ca-combobox-max-height`. @default false
     */
    inline?:            boolean;
    /** Submits the value (or each value) in a `<form>` under this name. */
    name?:              string;
  }

  let {
    value             = $bindable<string | string[] | undefined>(undefined),
    multiple          = false,
    options,
    option: optionContent,
    placeholder,
    searchPlaceholder,
    disabled          = false,
    label,
    hideLabel         = false,
    width,
    ariaLabel,
    class: className  = '',
    error,
    description,
    required          = false,
    optional          = false,
    size              = 'md',
    variant,
    emptyText,
    onchange,
    oncreate,
    creatable         = false,
    createSeparators,
    validateCreate,
    max,
    showCount         = false,
    loadOptions,
    debounce          = 200,
    minChars          = 0,
    virtualize        = false,
    sheet             = false,
    inline            = false,
    name,
    ...rest
  }: Props = $props();

  // ── Selection ──────────────────────────────────────────────────────────────
  let selectedValues = $derived<string[]>(
    multiple
      ? (Array.isArray(value) ? value : [])
      : (typeof value === 'string' && value ? [value] : [])
  );

  function isSelected(v: string) {
    return selectedValues.includes(v);
  }

  function writeValue(next: string[]) {
    refusal = '';
    if (multiple) {
      value = next;
      onchange?.(next);
    } else {
      value = next[0] ?? '';
      onchange?.(next[0] ?? '');
    }
  }

  // ── State ─────────────────────────────────────────────────────────────────
  let query       = $state('');
  /** Why the last pick or new tag was refused; an alert until the text or the value changes, or the list closes. */
  let refusal     = $state('');
  let searchInput = $state<HTMLInputElement | null>(null);
  let open        = $derived(inline);
  let trigger     = $state<HTMLElement | null>(null);
  let popup       = $state<HTMLElement | null>(null);

  const triggerId = uid('cbx');
  const named = $derived(valueTriggerName(triggerId, { label, ariaLabel }));

  // An inline list is part of the page: it never takes the focus by itself.
  $effect(() => { if (!inline) focusTextField(searchInput); });

  // ── Label for the trigger (single mode) ──────────────────────────────────
  /** Labels of every option `loadOptions` has returned, so a chosen value keeps its label once the list has moved on. */
  const known = new Map<string, string>();
  const labelOf = (v: string) => options.find(o => o.value === v)?.label ?? known.get(v);
  const chosen = $derived(multiple ? undefined : labelOf(value as string));
  const selectedLabel = $derived(chosen ?? placeholder ?? t().combobox.placeholder);

  // ── Remote options (`loadOptions`) ────────────────────────────────────────
  let remote       = $state<ComboboxOption[]>([]);
  let remoteTotal  = $state<number | undefined>(undefined);
  let loading      = $state(false);
  let loadFailed   = $state(false);
  let keepHighlight = false;
  let request      = 0;
  let controller: AbortController | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let askedFor: string | null = null;
  const source = $derived(loadOptions ? remote : options);
  const tooShort = $derived(!!loadOptions && query.trim().length < minChars);

  function cancelLoad() {
    clearTimeout(timer);
    controller?.abort();
    controller = null;
    request++;
    loading = false;
  }

  function load(q: string, append: boolean) {
    if (!loadOptions) return;
    cancelLoad();
    loadFailed = false;
    if (q.trim().length < minChars) {
      remote = [];
      remoteTotal = undefined;
      return;
    }
    const mine = ++request;
    const ctl = (controller = new AbortController());
    loading = true;
    loadOptions(q, { signal: ctl.signal, offset: append ? remote.length : 0 }).then(
      (answer) => {
        if (mine !== request) return;
        const page: ComboboxPage = Array.isArray(answer) ? { options: answer } : answer;
        for (const o of page.options) known.set(o.value, o.label);
        keepHighlight = append;
        remote = append ? [...remote, ...page.options] : page.options;
        remoteTotal = page.total;
        loading = false;
      },
      () => {
        if (mine !== request) return;
        loading = false;
        loadFailed = true;
      },
    );
  }

  /** The next page, when the server says there is one. */
  function loadMore() {
    if (loading || loadFailed || remoteTotal === undefined || remote.length >= remoteTotal) return;
    load(query, true);
  }

  // Open: ask at once. Text changes: ask after `debounce`. Close: drop whatever is pending.
  $effect(() => {
    if (!loadOptions) return;
    if (!open) {
      untrack(() => { cancelLoad(); askedFor = null; });
      return;
    }
    const q = query;
    untrack(() => {
      if (askedFor === null) {
        askedFor = q;
        load(q, false);
      } else if (q !== askedFor) {
        askedFor = q;
        clearTimeout(timer);
        loading = q.trim().length >= minChars;
        timer = setTimeout(() => load(q, false), debounce);
      }
    });
  });

  // ── Filtered options ──────────────────────────────────────────────────────
  let trimmedQuery = $derived(fold(query.trim()));

  let filtered = $derived(loadOptions ? remote : rankMatches(options, query, o => o.label));

  // Show "Create …" row when creatable, query is non-empty, and no exact match
  let showCreate = $derived(
    !!creatable &&
    trimmedQuery !== '' &&
    !source.some(o => fold(o.label) === trimmedQuery)
  );

  // All items fed into the listbox: filtered options + optional create row
  interface CreateRow { _create: true; label: string; value: string }
  type Row = ComboboxOption | CreateRow;
  // Grouped options are gathered under their group (placed where it first appears) so that list order, listbox
  // index and visual order agree; ungrouped options keep their place. Without any `group` this is `filtered`.
  let ordered = $derived.by(() => {
    if (!filtered.some(o => o.group !== undefined)) return filtered;
    const out: ComboboxOption[] = [];
    const placed = new Set<string>();
    for (const o of filtered) {
      if (o.group === undefined) out.push(o);
      else if (!placed.has(o.group)) {
        placed.add(o.group);
        out.push(...filtered.filter(x => x.group === o.group));
      }
    }
    return out;
  });
  let rows = $derived<Row[]>(
    showCreate
      ? [...ordered, { _create: true, label: t().combobox.create(query.trim()), value: query.trim() } as CreateRow]
      : ordered
  );

  // `rows` already has each group contiguous, so a section is a run of equal `group`. `i` stays the index into
  // `rows`, which the listbox navigates, so headers are never highlighted or typed to. A group with no match
  // has no rows, hence no section and no header. Ungrouped rows (and "Create …") are not wrapped.
  let sections = $derived.by(() => {
    const out: { key: number; group: string | undefined; items: { row: Row; i: number }[] }[] = [];
    rows.forEach((row, i) => {
      const group = '_create' in row ? undefined : (row as ComboboxOption).group;
      const last = out[out.length - 1];
      if (last && last.group === group) last.items.push({ row, i });
      else out.push({ key: i, group, items: [{ row, i }] });
    });
    return out;
  });

  // ── Virtual window (`virtualize`) ─────────────────────────────────────────
  // Rows are one fixed height (`--ca-cb-row`, measured once) and sit at `index * height`; only those in view
  // (plus a few above and below) are in the DOM. `group` headers are not drawn: they would break the fixed grid.
  const OVERSCAN = 6;
  let scrollTop = $state(0);
  let viewH     = $state(240);
  let rowH      = $state(36);
  let viewport  = $state<HTMLElement | null>(null);
  const windowStart = $derived(virtualize ? Math.max(0, Math.floor(scrollTop / rowH) - OVERSCAN) : 0);
  const windowEnd   = $derived(virtualize ? Math.min(rows.length, Math.ceil((scrollTop + viewH) / rowH) + OVERSCAN) : rows.length);
  const windowRows  = $derived(virtualize ? rows.slice(windowStart, windowEnd).map((row, k) => ({ row, i: windowStart + k })) : []);

  $effect(() => {
    if (!virtualize || !viewport) return;
    void windowRows;
    const first = viewport.querySelector<HTMLElement>('[role="option"]');
    // Fractional (2.25rem is 33.75px at a 15px root): a rounded height drifts one row per ~50 over thousands.
    const h = first?.getBoundingClientRect().height ?? 0;
    if (h > 0 && Math.abs(h - rowH) > 0.01) rowH = h;
  });

  function reveal(i: number) {
    if (!viewport) return;
    const top = i * rowH;
    if (top < viewport.scrollTop) viewport.scrollTop = top;
    else if (top + rowH > viewport.scrollTop + viewport.clientHeight) viewport.scrollTop = top + rowH - viewport.clientHeight;
    scrollTop = viewport.scrollTop;
  }

  /** Scrolls the list, and only the list, to an option. */
  function revealInline(id: string) {
    const el = document.getElementById(id);
    if (!el || !viewport) return;
    const box = viewport.getBoundingClientRect();
    const row = el.getBoundingClientRect();
    viewport.scrollTop += Math.min(0, row.top - box.top) + Math.max(0, row.bottom - box.bottom);
  }

  function onViewportScroll(e: Event) {
    const el = e.currentTarget as HTMLElement;
    scrollTop = el.scrollTop;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 48) loadMore();
  }

  // ── Sheet on a touch screen ───────────────────────────────────────────────
  /** Decided when the list opens, so a list never swaps between popover and sheet while in use. */
  let asSheet = $state(false);

  function openList() {
    primeKeyboard();
    asSheet = sheet === 'coarse' && matchMedia('(pointer: coarse)').matches;
    open = true;
  }

  let rootClass = $derived(
    ['ca-combobox', multiple ? 'ca-combobox--multiple' : '', size === 'sm' ? 'ca-combobox--sm' : '', size === 'lg' ? 'ca-combobox--lg' : '', error ? 'ca-combobox--error' : '', className]
      .filter(Boolean).join(' ')
  );

  // ── Listbox primitive ─────────────────────────────────────────────────────
  const listbox = createListbox({
    mode: 'activedescendant',
    spaceSelects: false,
    items: () =>
      rows.map((row, i) => ({
        id: `${triggerId}-opt-${i}`,
        // Inline the list is part of the page: `scrollIntoView` would move the page to it.
        el: () => (inline ? null : document.getElementById(`${triggerId}-opt-${i}`)),
        text: row.label,
        disabled: (row as ComboboxOption).disabled,
      })),
    onSelect: (_item, i) => choose(rows[i]),
    onHighlight: (_item, i) => {
      if (i < 0) return;
      if (virtualize) reveal(i);
      else if (inline) revealInline(`${triggerId}-opt-${i}`);
      if (loadOptions && i >= remote.length - 1) loadMore();
    },
  });

  $effect(() => {
    void filtered;
    if (keepHighlight) {
      keepHighlight = false;
      return;
    }
    if (open) listbox.first();
  });

  // ── Choose ────────────────────────────────────────────────────────────────
  function choose(row: Row) {
    if (!row || disabled) return;
    if ((row as ComboboxOption).disabled) return;

    if ('_create' in row && row._create) {
      // creatable: add new tag
      const newVal = row.value;
      const why = refuse(newVal, true);
      if (why) {
        refusal = why;
        return;
      }
      writeValue(multiple ? [...selectedValues, newVal] : [newVal]);
      oncreate?.(newVal);
      query = '';
      if (multiple) listbox.first(); else close();
      return;
    }

    const opt = row as ComboboxOption;
    if (multiple) {
      const already = selectedValues.includes(opt.value);
      const why = already ? '' : refuse(opt.value, false);
      if (why) {
        refusal = why;
        return;
      }
      const next = already
        ? selectedValues.filter(v => v !== opt.value)
        : [...selectedValues, opt.value];
      writeValue(next);
      query = '';
      listbox.first();
      // keep open in multiple mode
    } else {
      writeValue([opt.value]);
      close();
    }
  }

  function removeChip(val: string) {
    writeValue(selectedValues.filter(v => v !== val));
  }

  /** A typed or pasted tag: the option with that label, else a new one. `null` when added, else why not. */
  function addTag(tag: string): string | null {
    const match = source.find(o => fold(o.label) === fold(tag));
    const added = match?.value ?? tag;
    if (match?.disabled) return '';
    if (match && isSelected(added)) return t().combobox.exists;
    const why = refuse(added, !match);
    if (why) return why;
    writeValue([...selectedValues, added]);
    if (!match) oncreate?.(added);
    return null;
  }

  function onQueryInput(e: Event) {
    const { value: text } = e.currentTarget as HTMLInputElement;
    const { isComposing, inputType } = e as InputEvent;
    refusal = '';
    if (!multiple || !creatable || !createSeparators || isComposing) return;
    const done = commitTags(text, createSeparators, inputType === 'insertFromPaste', addTag);
    if (done) ({ rest: query, why: refusal } = done);
  }

  /** A refusal message, or `''` to go on: the limit of `max`, then (for a new tag) duplicates and `validateCreate`. */
  function refuse(adding: string, created: boolean): string {
    if (!multiple) return '';
    if (max !== undefined && selectedValues.length >= max) return t().combobox.limit(max);
    if (!created) return '';
    if (selectedValues.some(v => fold(v) === fold(adding))) return t().combobox.exists;
    return validateCreate?.(adding) ?? '';
  }

  function close(restoreFocus = true) {
    // Inline there is nothing to close: the text and the highlight stay.
    if (inline) return void (refusal = '');
    open = false;
    asSheet = false;
    refusal = '';
    query = '';
    listbox.clear();
    if (restoreFocus) trigger?.focus({ preventScroll: true });
  }

  /** `creatable`: text typed and left behind when the list closes is kept as a new value, not thrown away. */
  function keepFreeText() {
    if (creatable && showCreate) choose(rows[rows.length - 1]);
  }

  function onInputKeydown(e: KeyboardEvent) {
    // An IME composition owns its keys: Enter accepts the candidate, it does not choose a row.
    if (e.isComposing) return;
    if (e.key === 'Escape' && inline) {
      if (query !== '') { e.preventDefault(); query = refusal = ''; }
      return;
    }
    if (e.key === 'Tab') {
      keepFreeText();
      return close(false);
    }

    if (e.key === 'Backspace' && query === '' && multiple && selectedValues.length > 0) {
      removeChip(selectedValues[selectedValues.length - 1]);
      return;
    }
    // Printable keys belong to the field (it filters by text); only navigation keys reach the listbox.
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) return;
    listbox.onkeydown(e);
  }
</script>

<div {...rest} class={[rootClass, className]} style:--ca-field-width={fieldWidth(width)} data-ca-field={variant}>
  {#if label}
    <label for={triggerId} id="{triggerId}-label" class={['ca-combobox__label', { 'ca-sr-only': hideLabel }]}>
      {label}{#if required}<span class="ca-combobox__req" aria-hidden="true"> *</span><span class="ca-sr-only"> ({t().combobox.required})</span>{/if}{#if optional && !required}{' '}<span class="ca-field-optional">({t().common.optional})</span>{/if}
    </label>
  {/if}
  {#if multiple && selectedValues.length > 0}
    <div class="ca-combobox__chips" role="group" aria-label={t().combobox.selectedValues}>
      {#each selectedValues as val (val)}
        {@const chipLabel = labelOf(val) ?? val}
        <!-- The real Chip (#1086): its CSS is scoped, so hand-written `ca-chip` markup rendered unstyled. -->
        <Chip label={chipLabel} size="sm" deletable ondelete={() => removeChip(val)} class="ca-combobox__chip" />
      {/each}
    </div>
  {/if}

  {#if !inline}
    <!-- svelte-ignore a11y_role_supports_aria_props_implicit -->
    <button
      type="button"
      bind:this={trigger}
      id={triggerId}
      class="ca-combobox__trigger"
      data-ca-field-ring={fieldBox({ error, disabled })}
      {disabled}
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-controls={open ? `${triggerId}-popup` : undefined}
      aria-labelledby={named.labelledby}
      aria-describedby={error ? `${triggerId}-err` : description ? `${triggerId}-hint` : undefined}
      aria-invalid={error ? 'true' : undefined}
      data-state={open ? 'open' : 'closed'}
      onclick={() => {
        if (open) return close();
        openList();
      }}
      onkeydown={(e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          if (!open) openList();
        }
      }}
    >
      {#if named.nameText}<span id="{triggerId}-name" hidden>{named.nameText}</span>{/if}
      <span id="{triggerId}-value" class="ca-combobox__trigger-label" data-placeholder={chosen === undefined ? '' : undefined}>
        {#if multiple && showCount && selectedValues.length > 0}
          <span class="ca-combobox__trigger-count" aria-hidden="true">{t().combobox.selectedCount(selectedValues.length)}</span>
        {:else}
          {selectedLabel}
        {/if}
      </span>
      <ChevronDown size={16} class="ca-combobox__chevron" />
    </button>
  {/if}
  {#if required}
    <input
      class="ca-validity-proxy"
      tabindex="-1"
      aria-hidden="true"
      required
      value={selectedValues[0] ?? ''}
      oninvalid={(e) => { e.preventDefault(); (inline ? searchInput : trigger)?.focus(); }}
    />
  {/if}

  {#if error}
    <p id="{triggerId}-err" class="ca-combobox__hint ca-combobox__hint--error" role="alert">{error}</p>
  {:else if description}
    <p id="{triggerId}-hint" class="ca-combobox__hint">{description}</p>
  {/if}

  {#snippet optionRow(row: Row, i: number)}
    {@const isCreate = '_create' in row && row._create}
    {@const selected = !isCreate && isSelected((row as ComboboxOption).value)}
    {@const parts = isCreate ? null : splitMatch(row.label, query)}
    <!-- svelte-ignore a11y_interactive_supports_focus, a11y_click_events_have_key_events -->
    <div
      id="{triggerId}-opt-{i}"
      role="option"
      class={['ca-combobox__item', { 'ca-combobox__item--virtual': virtualize, 'ca-combobox__item--create': isCreate }]}
      aria-setsize={virtualize ? rows.length : undefined}
      aria-posinset={virtualize ? i + 1 : undefined}
      style={virtualize ? `--ca-cb-top:${i}` : undefined}
      aria-selected={selected}
      aria-disabled={(row as ComboboxOption).disabled ? 'true' : undefined}
      data-disabled={(row as ComboboxOption).disabled ? '' : undefined}
      data-highlighted={listbox.isHighlighted(i) ? '' : undefined}
      data-selected={selected ? '' : undefined}
      onclick={() => choose(row)}
      onpointermove={() => !(row as ComboboxOption).disabled && listbox.highlight(i)}
    >
      <OptionContent block="ca-combobox" item={row as ComboboxOption} {selected} content={isCreate ? undefined : optionContent}>
        {#if parts}{parts[0]}<Highlight>{parts[1]}</Highlight>{parts[2]}{:else}{row.label}{/if}
      </OptionContent>
      {#if selected}
        <Check size={14} class="ca-combobox__item-check" />
      {/if}
    </div>
  {/snippet}

  {#snippet panel()}
    <div class={['ca-combobox__panel', { 'ca-combobox__panel--sheet': asSheet }]}>
      <div class="ca-combobox__search-wrap">
        <!-- In the sheet the dialog's own `showModal()` focus is what keeps the field focused (it was opened by a tap, so the keyboard may rise). -->
        <!-- svelte-ignore a11y_autofocus -->
        <input
          id={inline ? triggerId : undefined}
          {disabled}
          aria-describedby={inline ? (error ? `${triggerId}-err` : description ? `${triggerId}-hint` : undefined) : undefined}
          aria-invalid={inline && error ? 'true' : undefined}
          autofocus={asSheet}
          bind:this={searchInput}
          bind:value={query}
          type="text"
          role="combobox"
          class="ca-combobox__input"
          autocomplete="off"
          placeholder={searchPlaceholder ?? t().combobox.searchPlaceholder}
          aria-label={inline && label ? undefined : ((inline && ariaLabel) || (searchPlaceholder ?? t().combobox.searchPlaceholder))}
          aria-controls="{triggerId}-list"
          aria-expanded="true"
          aria-autocomplete="list"
          aria-activedescendant={listbox.activeDescendant}
          onkeydown={onInputKeydown}
          oninput={onQueryInput}
          oncompositionend={onQueryInput}
        />
      </div>
      {#if refusal}<p class="ca-combobox__refusal" role="alert">{refusal}</p>{/if}
      <div
        id="{triggerId}-list"
        role="listbox"
        aria-label={label ?? ariaLabel ?? placeholder ?? t().combobox.placeholder}
        aria-multiselectable={multiple ? 'true' : undefined}
        aria-busy={loading ? 'true' : undefined}
        class={['ca-combobox__viewport', { 'ca-combobox__viewport--virtual': virtualize }]}
        data-described={source.some(o => o.description) ? '' : undefined}
        bind:this={viewport}
        bind:clientHeight={viewH}
        onscroll={onViewportScroll}
      >
        {#if virtualize}
          <div role="presentation" class="ca-combobox__spacer" style="--ca-cb-count:{rows.length}">
            {#each windowRows as item (item.row.value)}
              {@render optionRow(item.row, item.i)}
            {/each}
          </div>
        {:else}
          {#each sections as section (section.key)}
            {#if section.group !== undefined}
              <div class="ca-combobox__group" role="group" aria-labelledby="{triggerId}-grp-{section.key}">
                <div id="{triggerId}-grp-{section.key}" class="ca-combobox__group-label">{section.group}</div>
                {#each section.items as item (item.row.value)}
                  {@render optionRow(item.row, item.i)}
                {/each}
              </div>
            {:else}
              {#each section.items as item (item.row.value)}
                {@render optionRow(item.row, item.i)}
              {/each}
            {/if}
          {/each}
        {/if}
      </div>
      {#if loadFailed}
        <div class="ca-combobox__status ca-combobox__status--error" role="alert">
          <span>{t().combobox.loadError}</span>
          <button type="button" class="ca-combobox__retry" onclick={() => load(query, false)}>{t().combobox.retry}</button>
        </div>
      {:else if loading}
        <div class="ca-combobox__status" role="status">{t().combobox.loading}</div>
      {:else if tooShort}
        <div class="ca-combobox__empty">{t().combobox.minChars(minChars)}</div>
      {:else if rows.length === 0}
        <div class="ca-combobox__empty">{emptyText ?? t().combobox.empty}</div>
      {:else if remoteTotal !== undefined}
        <div class="ca-combobox__status" role="status">{t().combobox.showing(remote.length, remoteTotal)}</div>
      {/if}
    </div>
  {/snippet}

  {#if name}
    {#each selectedValues as val (val)}<input type="hidden" {name} value={val} {disabled} />{/each}
  {/if}

  {#if inline}
    <div class="ca-combobox__inline">{@render panel()}</div>
  {:else if asSheet}
    <Sheet
      open={open && asSheet}
      title={label ?? ariaLabel ?? placeholder ?? t().combobox.placeholder}
      onclose={() => { keepFreeText(); close(); }}
      class="ca-combobox__sheet"
    >
      {@render panel()}
    </Sheet>
  {:else}
    <FloatingLayer
      anchor={trigger}
      {open}
      side="bottom"
      align="start"
      sideOffset={4}
      sameWidth
      bind:ref={popup}
      id="{triggerId}-popup"
      class="ca-combobox__content"
      onDismiss={(reason) => {
        // Esc clears the typed text first; with nothing typed it closes the list.
        if (reason === 'escape' && query !== '') {
          query = refusal = '';
          return;
        }
        if (reason !== 'escape') keepFreeText();
        close(reason === 'escape');
      }}
    >
      {@render panel()}
    </FloatingLayer>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    :global(.ca-combobox) {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: var(--ca-cb-gap, var(--ca-field-gap, var(--ca-space-1)));
      width: var(--ca-field-width, 100%);
      min-width: var(--ca-field-min-width, 0);
    }

    /* ── Label ─────────────────────────────────────────────────── */
    :global(.ca-combobox__label) {
      display: block;
      font-size: var(--ca-font-size-label);
      font-weight: var(--ca-font-weight-medium);
      color: var(--ca-text-primary);
      line-height: var(--ca-cb-label-line-height, var(--ca-field-label-leading, var(--ca-line-height-snug)));
      letter-spacing: var(--ca-cb-label-tracking, var(--ca-field-label-tracking, inherit));
      user-select: none;
    }

    :global(.ca-combobox__req) {
      color: var(--ca-field-required-color, var(--ca-semantic-error));
    }

    /* ── Chips row (multiple mode) ──────────────────────────────── */
    :global(.ca-combobox__chips) {
      display: flex;
      flex-wrap: wrap;
      gap: var(--ca-space-1);
    }

    /* ── Trigger ───────────────────────────────────────────────── */
    :global(.ca-combobox__trigger) {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      padding: var(--ca-space-1) var(--ca-space-2-5);
      min-height: var(--ca-control-height);
      border-radius: var(--ca-field-radius, var(--ca-radius-control));
      cursor: pointer;
      font-size: var(--ca-input-font-size);
      letter-spacing: var(--ca-cb-letter-spacing, var(--ca-input-letter-spacing, inherit));
      line-height: var(--ca-cb-line-height, var(--ca-input-line-height, inherit));
      color: var(--ca-text-primary);
      font-family: inherit;
      text-align: left;
    }

    :global(.ca-combobox__trigger-label) {
      flex: 1;
      min-width: 0;
      overflow-wrap: anywhere;
    }

    .ca-combobox__trigger-label[data-placeholder] { color: var(--ca-text-hint); }

    :global(.ca-combobox__trigger-count) {
      color: var(--ca-brand-text);
      font-weight: var(--ca-font-weight-medium);
    }

    :global(.ca-combobox__chevron) {
      color: var(--ca-text-hint);
      flex-shrink: 0;
      transition: transform var(--ca-duration-fast) var(--ca-ease-standard);
    }

    :global(.ca-combobox__trigger[data-state="open"] .ca-combobox__chevron) {
      transform: rotate(180deg);
    }

    /* ── Size: sm ──────────────────────────────────────────────── */
    :global(.ca-combobox--sm .ca-combobox__trigger) {
      min-height: var(--ca-control-height-sm);
      padding: calc(var(--ca-space-1) / 2) var(--ca-space-2);
      font-size: var(--ca-input-font-size-sm);
    }

    /* ── Helper / error text ───────────────────────────────────── */
    :global(.ca-combobox__hint) {
      font-size: var(--ca-font-size-caption);
      color: var(--ca-field-hint-color, var(--ca-text-secondary));
      margin: 0;
      line-height: var(--ca-cb-hint-leading, var(--ca-field-hint-leading, var(--ca-line-height-snug)));
      letter-spacing: var(--ca-cb-hint-tracking, var(--ca-field-hint-tracking, inherit));
    }

    :global(.ca-combobox__hint--error) {
      color: var(--ca-semantic-error);
    }

    /* ── Dropdown content ──────────────────────────────────────── */
    :global(.ca-combobox__content) {
      border-radius: var(--ca-radius-lg);
      background: var(--ca-surface-floating, var(--ca-surface-overlay));
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      box-shadow: var(--ca-shadow-lg);
      overflow: hidden;
      min-width: var(--ca-anchor-width, 200px);
    }

    .ca-combobox__search-wrap {
      padding: var(--ca-space-2);
      border-bottom: var(--ca-border-width) solid var(--ca-outline-subtle);
    }

    :global(.ca-combobox__input) {
      width: 100%;
      padding: var(--ca-space-1-5) var(--ca-space-2-5);
      border-radius: var(--ca-radius-sm);
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      background: var(--ca-action-hover);
      font-size: var(--ca-input-font-size);
      color: var(--ca-text-primary);
      font-family: inherit;
      box-sizing: border-box;
    }

    .ca-combobox__inline {
      display: flex;
      flex-direction: column;
      min-height: 0;
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      border-radius: var(--ca-radius-md);
      overflow: hidden;
    }
    :global(.ca-combobox__viewport) {
      max-height: var(--ca-combobox-max-height, 240px);
      overflow-y: auto;
      padding: var(--ca-space-1);
    }

    :global(.ca-combobox__group-label) {
      padding: var(--ca-space-1-5) var(--ca-space-2-5) var(--ca-space-1);
      font-size: var(--ca-font-size-caption);
      font-weight: var(--ca-font-weight-medium);
      color: var(--ca-text-secondary);
      user-select: none;
    }

    :global(.ca-combobox__item) {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: var(--ca-space-2) var(--ca-space-2-5);
      border-radius: var(--ca-radius-sm);
      cursor: pointer;
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-primary);
      transition: background var(--ca-paint-fast) var(--ca-ease-standard);
    }

    :global(.ca-combobox__item[data-highlighted]) {
      background: var(--ca-action-hover);
    }

    :global(.ca-combobox__item[data-disabled]) {
      color: var(--ca-text-disabled);
      pointer-events: none;
    }

    :global(.ca-combobox__item-check) {
      color: var(--ca-brand-text);
      flex-shrink: 0;
    }

    :global(.ca-combobox__item--create) {
      color: var(--ca-brand-text);
      font-style: italic;
    }

    /* A refused pick or new tag: why, under the search field (#1214). */
    .ca-combobox__refusal {
      margin: 0;
      padding: var(--ca-space-1) var(--ca-space-3);
      color: var(--ca-semantic-error);
      font-size: var(--ca-font-size-caption);
    }

    /* Loading, "Showing N of M" and a failed load: one line under the list. */
    .ca-combobox__status {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--ca-space-2);
      padding: var(--ca-space-2) var(--ca-space-2-5);
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
    }
    .ca-combobox__status--error {
      color: var(--ca-semantic-error);
    }
    .ca-combobox__retry {
      min-height: var(--ca-control-height-sm);
      padding: 0 var(--ca-space-2-5);
      border: var(--ca-border-width) solid currentColor;
      border-radius: var(--ca-radius-sm);
      background: transparent;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }

    .ca-combobox__empty {
      padding: var(--ca-space-4) var(--ca-space-2-5);
      text-align: center;
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-hint);
    }

    /* forced-colors */
    @media (forced-colors: active) {
      :global(.ca-combobox__chips) { gap: var(--ca-space-1); }
      :global(.ca-combobox__chip)  { border-color: CanvasText; }
    }

    /* ── Size: lg (public forms; the height of a Button lg) ──── */
    :global(.ca-combobox--lg .ca-combobox__trigger) {
      min-height: var(--ca-field-height-lg, var(--ca-control-height-lg));
      font-size: var(--ca-font-size-body1);
    }
}
</style>
