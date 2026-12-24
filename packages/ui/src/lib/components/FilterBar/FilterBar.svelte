<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { untrack } from 'svelte';
  import { ListFilter } from '@lucide/svelte';
  import Select from '../Select/Select.svelte';
  import Button from '../Button/Button.svelte';
  import Sheet from '../Sheet/Sheet.svelte';
  import ActiveFilterChips from './ActiveFilterChips.svelte';
  import { activeFilters, clearedFilters, pick, type FilterSpec, type FilterValues } from './filters.js';
  import { announce } from '../../utils/announce.js';
  import { responsive } from '../../stores/responsive.svelte.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { filterBar } from '../../i18n/groups/filterBar.js';
  const t = useMessages(filterBar);

  /**
   * Filters of a list (#1192), with the applied ones as removable chips under them.
   *
   * `instant` (the default from 768px up): every choice calls `onchange` at once, focus stays on the control.
   * `apply` (the default below it): one "Filters" button opens a sheet with a draft; nothing changes until
   * "Show N results", and closing the sheet drops the draft.
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'onchange' | 'class'> {
    filters:  FilterSpec[];
    /** The filters in force, by `id`. Keys it has no spec for are ignored. */
    value?:   FilterValues;
    /** The new values, for the filter ids only: pass them to `useUrlState().set()` and the other params (tab, period) stay as they are. */
    onchange?: (next: FilterValues) => void;
    mode?:    'instant' | 'apply';
    /** Total results now. Spoken once per change in a polite live region. Leave it out to say nothing. */
    count?:   number;
    /** Results the draft would give, for "Show N results" in `apply` mode. A newer draft wins over an older, slower answer. */
    previewCount?: (draft: FilterValues) => number | Promise<number>;
    class?:   string;
  }

  let { filters, value = $bindable({}), onchange, mode, count, previewCount, class: className = '', ...rest }: Props = $props();

  // The default follows the viewport; an explicit `mode` always wins.
  $effect(() => (mode ? undefined : responsive.init()));
  const effective = $derived(mode ?? (responsive.isMobile ? 'apply' : 'instant'));

  const current = $derived(pick(filters, value));
  const chips = $derived(activeFilters(filters, current, commit));

  function commit(next: FilterValues) {
    value = next;
    onchange?.(next);
  }
  function setOne(id: string, v: string) {
    commit({ ...current, [id]: v });
  }

  // One announcement per change of the count; the first value is the page as it opened.
  let lastCount: number | undefined = untrack(() => count);
  $effect(() => {
    const n = count;
    if (n === lastCount) return;
    lastCount = n;
    if (n !== undefined) announce(t().filterBar.results(n));
  });

  // In the row the closed trigger is the filter's only name; in the sheet the label stands above it.
  const optionsOf = (s: FilterSpec, row: boolean) => [
    { value: s.defaultValue ?? '', label: t().filterBar.all, triggerLabel: row ? s.label : undefined },
    ...s.options,
  ];

  // Apply mode: the sheet edits a draft of its own.
  let open = $state(false);
  let draft = $state<FilterValues>({});
  let preview = $state<number | undefined>(undefined);
  let token = 0;
  $effect(() => {
    if (!open) return;
    draft = untrack(() => ({ ...current }));
  });
  $effect(() => {
    const d = $state.snapshot(draft);
    if (!open || !previewCount) return;
    const mine = ++token;
    Promise.resolve(previewCount(d)).then((n) => { if (mine === token) preview = n; }, () => { if (mine === token) preview = undefined; });
  });
  function applyDraft() {
    commit({ ...draft });
    open = false;
  }
  const inForce = $derived(chips.length);
</script>

<div {...rest} class="ca-filter-bar {className}">
  {#if effective === 'instant'}
    <div class="ca-filter-bar__controls" role="group" aria-label={t().filterBar.filters}>
      {#each filters as f (f.id)}
        <Select
          size="sm"
          width="auto"
          label={f.label}
          hideLabel
          options={optionsOf(f, true)}
          value={current[f.id]}
          onchange={(v) => setOne(f.id, v)}
        />
      {/each}
    </div>
  {:else}
    <Button variant="outlined" size="sm" aria-haspopup="dialog" onclick={() => (open = true)}>
      {#snippet leading()}<ListFilter size={16} />{/snippet}
      {t().filterBar.filters}{#if inForce}<span class="ca-filter-bar__count"><span class="ca-sr-only">{', '}</span>{inForce}</span>{/if}
    </Button>
    <Sheet bind:open title={t().filterBar.filters}>
      <div class="ca-filter-bar__sheet">
        {#each filters as f (f.id)}
          <Select
            label={f.label}
            options={optionsOf(f, false)}
            value={draft[f.id]}
            onchange={(v) => (draft = { ...draft, [f.id]: v })}
          />
        {/each}
      </div>
      {#snippet footer()}
        <div class="ca-filter-bar__footer">
          <Button variant="ghost" onclick={() => (draft = clearedFilters(filters))}>{t().filterBar.clear}</Button>
          <Button onclick={applyDraft}>{t().filterBar.apply(preview)}</Button>
        </div>
      {/snippet}
    </Sheet>
  {/if}
  <ActiveFilterChips filters={chips} onclear={() => commit(clearedFilters(filters))} />
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-filter-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ca-space-2) var(--ca-space-3);
      min-width: 0;
    }
    .ca-filter-bar__controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ca-space-2);
    }
    .ca-filter-bar__count {
      margin-inline-start: var(--ca-space-1);
      color: var(--ca-brand-text);
      font-variant-numeric: tabular-nums;
    }
    .ca-filter-bar__sheet {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-4);
    }
    .ca-filter-bar__footer {
      display: flex;
      justify-content: space-between;
      gap: var(--ca-space-2);
      width: 100%;
    }
}
</style>
