<script lang="ts">
  import Boundary from '../components/Boundary/Boundary.svelte';
  import { createResource, type ResourceOptions } from './resource.svelte.js';
  let { load, options }: { load: () => Promise<string>; options: ResourceOptions<string> } = $props();
  // svelte-ignore state_referenced_locally
  export const resource = createResource(load, options);
</script>

<Boundary {resource}>
  {#snippet children(data)}<p>{data}</p>{/snippet}
</Boundary>
