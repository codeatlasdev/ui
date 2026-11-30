<script lang="ts">
  import { useUrlState, urlParam } from '../../utils/index.js';
  import FilterBar from './FilterBar.svelte';
  import EmptyResults from './EmptyResults.svelte';
  import { activeFilters, clearedFilters, type FilterSpec } from './filters.js';

  let { mode, count = 12, previewCount }: { mode?: 'instant' | 'apply'; count?: number; previewCount?: (d: Record<string, string>) => number | Promise<number> } = $props();

  const specs: FilterSpec[] = [
    { id: 'status', label: 'Status', defaultValue: 'all', options: [{ value: 'open', label: 'Open' }, { value: 'done', label: 'Done' }] },
    { id: 'owner', label: 'Owner', defaultValue: 'all', options: [{ value: 'me', label: 'Me' }, { value: 'team', label: 'Team' }] },
  ];
  const s = useUrlState({
    status: urlParam.choice('status', ['all', 'open', 'done'], 'all', { replace: true }),
    owner: urlParam.choice('owner', ['all', 'me', 'team'], 'all', { replace: true }),
    tab: urlParam.choice('tab', ['a', 'b'], 'a'),
  });
  const values = $derived({ status: s.values.status, owner: s.values.owner });
  const chips = $derived(activeFilters(specs, values, (n) => s.set(n)));
</script>

<FilterBar filters={specs} value={values} onchange={(n) => s.set(n)} {mode} {count} {previewCount} />
<output data-testid="search">{s.values.status}|{s.values.owner}|{s.values.tab}</output>
{#if count === 0}<EmptyResults filters={chips} onclear={() => s.set(clearedFilters(specs))} />{/if}
