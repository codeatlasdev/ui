<script lang="ts">
  import Dialog from '../Dialog/Dialog.svelte';
  import Toaster from './Toaster.svelte';
  let { first = false, second = false }: { first?: boolean; second?: boolean } = $props();
</script>

<div data-testid="home"><Toaster /></div>
<Dialog open={first} title="Settings">One</Dialog>
<Dialog open={second} title="Delete?">Two</Dialog>
