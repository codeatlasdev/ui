<script lang="ts">
  // The registry itself, imported from `@codeatlasdev/ui/rules` and filtered in the page: what an agent reads with
  // `get_rules`, what `explain()` attaches to a finding. Nothing here is copied out of it.
  import { SearchField, SegmentedControl } from '@codeatlasdev/ui';
  import { rules, TOPICS, type Rule } from '@codeatlasdev/ui/rules';
  import { inlineMd } from '~/lib/inline-md';

  type Filter = 'all' | 'measured' | 'sourced' | 'heuristic';
  let query = $state('');
  let filter = $state<Filter>('all');
  let topic = $state<string>('all');
  let open = $state<string | null>('target-size-coarse');

  const STRENGTH: Record<Rule['strength'], string> = {
    standard: 'Standard',
    guideline: 'Platform guideline',
    empirical: 'Study',
    practice: 'Practice',
    heuristic: 'Our judgement',
  };

  const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const topicOf = new Map(TOPICS.flatMap((t) => t.rules.map((r) => [r.id, t.title] as const)));

  const shown = $derived.by(() => {
    const q = norm(query.trim());
    return rules.filter((r) => {
      if (topic !== 'all' && topicOf.get(r.id) !== topic) return false;
      if (filter === 'measured' && !r.detector) return false;
      if (filter === 'sourced' && r.sources.length === 0) return false;
      if (filter === 'heuristic' && r.strength !== 'heuristic') return false;
      return !q || norm(`${r.id} ${r.title} ${r.check} ${r.fix}`).includes(q);
    });
  });
</script>

<div class="rx">
  <div class="rx__bar">
    <SearchField bind:value={query} label="Search the rules" placeholder="Search: tap, contrast, truncate, focus…" debounce={0} count={query ? shown.length : undefined} />
    <SegmentedControl
      size="sm"
      aria-label="Which rules"
      bind:value={filter}
      items={[
        { value: 'all', label: 'All' },
        { value: 'measured', label: 'Measured on the page' },
        { value: 'sourced', label: 'With a source' },
        { value: 'heuristic', label: 'Our judgement' },
      ]}
    />
  </div>
  <div class="rx__topics" role="group" aria-label="Topic">
    <button type="button" aria-pressed={topic === 'all'} onclick={() => (topic = 'all')}>Every topic</button>
    {#each TOPICS as t (t.id)}
      <button type="button" aria-pressed={topic === t.title} onclick={() => (topic = t.title)}>
        {t.title} <span class="rx__n">{t.rules.length}</span>
      </button>
    {/each}
  </div>

  <p class="rx__count">{shown.length} of {rules.length} rules</p>

  <ul class="rx__list">
    {#each shown.slice(0, 40) as r (r.id)}
      <li class="rx__rule" data-open={open === r.id ? '' : undefined}>
        <button type="button" class="rx__head" aria-expanded={open === r.id} onclick={() => (open = open === r.id ? null : r.id)}>
          <code class="rx__id">{r.id}</code>
          <span class="rx__title">{r.title}</span>
          <span class="rx__tags">
            <span class="rx__tag" data-s={r.strength}>{STRENGTH[r.strength]}</span>
            {#if r.detector}<span class="rx__tag rx__tag--m">measured</span>{/if}
            {#if r.lint}<span class="rx__tag rx__tag--m">linted</span>{/if}
          </span>
        </button>
        {#if open === r.id}
          <dl class="rx__body">
            <div><dt>Check</dt><dd>{@html inlineMd(r.check)}</dd></div>
            <div><dt>Why</dt><dd>{@html inlineMd(r.why)}</dd></div>
            <div><dt>Fix</dt><dd>{@html inlineMd(r.fix)}</dd></div>
            <div>
              <dt>Decided by</dt>
              <dd>
                {r.detector ? `the detector ${r.detector}` : r.lint ? `the lint rule ${r.lint}` : `a ${r.checkable} review`}{r.scope ? `; applies to ${r.scope}` : ''}{r.sources.length ? `; sources ${r.sources.join(', ')}` : ''}
              </dd>
            </div>
          </dl>
        {/if}
      </li>
    {:else}
      <li class="rx__none">No rule matches. Try a shorter word.</li>
    {/each}
  </ul>
  {#if shown.length > 40}<p class="rx__more">{shown.length - 40} more: narrow the search to see them.</p>{/if}
</div>

<style>
  .rx {
    display: grid;
    gap: var(--ca-space-4);
    inline-size: 100%;
    text-align: start;
  }
  .rx__bar {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: var(--ca-space-3) var(--ca-space-4);
  }
  .rx__bar > :global(:first-child) {
    flex: 1 1 16rem;
  }
  .rx__topics {
    display: flex;
    flex-wrap: wrap;
    gap: var(--ca-space-2);
  }
  .rx__topics button {
    display: inline-flex;
    align-items: center;
    gap: var(--ca-space-1);
    min-block-size: 2rem;
    padding: 0 var(--ca-space-3);
    border: var(--ca-border-width) solid var(--ca-outline-control);
    border-radius: var(--ca-radius-pill);
    background: transparent;
    color: var(--ca-text-primary);
    font: inherit;
    font-size: var(--ca-font-size-body2);
  }
  .rx__topics button[aria-pressed='true'] {
    background: var(--ca-text-primary);
    border-color: var(--ca-text-primary);
    color: var(--ca-surface-base);
  }
  @media (pointer: coarse) {
    .rx__topics button {
      min-block-size: var(--ca-touch-target);
    }
  }
  .rx__n {
    font-variant-numeric: tabular-nums;
    opacity: 0.7;
  }
  .rx__count,
  .rx__more {
    margin: 0;
    color: var(--ca-text-secondary);
    font-size: var(--ca-font-size-body2);
    font-variant-numeric: tabular-nums;
  }
  .rx__list {
    margin: 0;
    padding: 0;
    list-style: none;
    border-block-start: var(--ca-border-width) solid var(--ca-outline-subtle);
    max-block-size: 30rem;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .rx__rule {
    border-block-end: var(--ca-border-width) solid var(--ca-outline-subtle);
  }
  .rx__head {
    display: grid;
    grid-template-columns: minmax(0, 14rem) minmax(0, 1fr) auto;
    align-items: baseline;
    gap: var(--ca-space-1) var(--ca-space-4);
    inline-size: 100%;
    padding: var(--ca-space-3) var(--ca-space-2);
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: start;
  }
  .rx__head:hover {
    background: var(--ca-action-hover);
  }
  @media (max-width: 899.98px) {
    .rx__head {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .rx__id {
    font-family: var(--ca-font-mono);
    font-size: var(--ca-font-size-body2);
    overflow-wrap: anywhere;
  }
  .rx__title {
    font-size: var(--ca-font-size-body2);
  }
  .rx__tags {
    display: flex;
    flex-wrap: wrap;
    gap: var(--ca-space-1);
  }
  .rx__tag {
    padding: 0 var(--ca-space-2);
    border-radius: var(--ca-radius-pill);
    background: var(--ca-surface-sunken);
    color: var(--ca-text-secondary);
    font-size: var(--ca-font-size-caption);
    white-space: nowrap;
  }
  .rx__tag[data-s='standard'],
  .rx__tag[data-s='guideline'],
  .rx__tag[data-s='empirical'] {
    background: var(--ca-action-selected);
    color: var(--ca-text-primary);
  }
  .rx__tag--m {
    border: var(--ca-border-width) solid var(--ca-outline-subtle);
    background: transparent;
  }
  .rx__body {
    display: grid;
    gap: var(--ca-space-2);
    margin: 0;
    padding: 0 var(--ca-space-2) var(--ca-space-4);
  }
  .rx__body > div {
    display: grid;
    grid-template-columns: 6.5rem minmax(0, 1fr);
    gap: var(--ca-space-3);
  }
  .rx__body dt {
    color: var(--ca-text-secondary);
    font-size: var(--ca-font-size-body2);
  }
  .rx__body dd {
    margin: 0;
    font-size: var(--ca-font-size-body2);
    line-height: 1.55;
    overflow-wrap: anywhere;
  }
  .rx__none {
    padding: var(--ca-space-4) var(--ca-space-2);
    color: var(--ca-text-secondary);
  }
</style>
