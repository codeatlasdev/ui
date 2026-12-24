<script lang="ts">
  import type { ToolViewProps } from './types.js';
  let { open }: ToolViewProps = $props();
</script>

<div data-report>
  <button type="button" onclick={() => open({ title: 'Report', component: Self })}>Open report</button>
</div>

<script lang="ts" module>
  import Self from './ReportBody.test.svelte';
</script>
