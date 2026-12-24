<script lang="ts">
  import { useTableState } from './table-state.svelte.js';
  import type { TableStateOptions } from './table-state-schema.js';
  let { expose, legacy, params }: { params?: TableStateOptions<'status'>['params']; expose: (t: ReturnType<typeof useTableState<'status'>>) => void; legacy?: TableStateOptions<'status'>['legacy'] } = $props();
  // svelte-ignore state_referenced_locally
  const table = useTableState({ sort: 'createdAt', desc: true, filters: ['status'], legacy, params });
  // svelte-ignore state_referenced_locally
  expose(table);
</script>
