<script lang="ts">
  // Internal: find a card by name. Enter goes to the next match; focus stays in the field.
  import { orgChart } from '../../i18n/groups/orgChart.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { searchItems } from '../../utils/search.js';
  import TextField from '../TextField/TextField.svelte';

  let { people, onfound }: { people: () => { id: string; label: string }[]; onfound: (id: string | undefined) => void } = $props();
  const t = useMessages(orgChart);
  let query = $state('');
  let at = $state(-1);
  let result = $state('');

  function next(from: number) {
    const hits = query.trim() ? searchItems(people(), query, { keys: ['label'] }) : [];
    at = hits.length ? (from + 1) % hits.length : -1;
    const hit = hits[at];
    result = hit ? t().orgChart.match(at + 1, hits.length, hit.label) : query.trim() ? t().orgChart.noMatch : '';
    onfound(hit?.id);
  }
</script>

<div class="ca-org__search">
  <TextField type="search" size="sm" hideLabel label={t().orgChart.find} placeholder={t().orgChart.find} bind:value={query} oninput={() => next(-1)} onkeydown={(e: KeyboardEvent) => e.key === 'Enter' && (e.preventDefault(), next(at))} />
  <span class="ca-org__result" role="status">{result}</span>
</div>
