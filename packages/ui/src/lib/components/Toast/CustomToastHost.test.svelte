<script lang="ts">
  import { overModal } from '../../actions/index.js';
  import { toast } from '../../stores/toast.svelte.js';
  import Dialog from '../Dialog/Dialog.svelte';
  let { first = false, second = false, attach = true, onclose }:
    { first?: boolean; second?: boolean; attach?: boolean; onclose?: () => void } = $props();
</script>

<div data-testid="home">
  <ul data-testid="cards" {@attach attach ? overModal : undefined}>
    {#each toast.items as item (item.id)}<li>{item.message}</li>{/each}
  </ul>
</div>
<Dialog open={first} title="Settings" onOpenChange={(open) => !open && onclose?.()}>One</Dialog>
<Dialog open={second} title="Delete?">Two</Dialog>
