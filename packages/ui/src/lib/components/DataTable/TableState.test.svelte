<script lang="ts">
  import { useTableState } from './table-state.svelte.js';
  let { expose }: { expose: (t: ReturnType<typeof useTableState<'status'>>) => void } = $props();
  const table = useTableState({ sort: 'createdAt', desc: true, filters: ['status'] });
  // svelte-ignore state_referenced_locally
  expose(table);
</script>
