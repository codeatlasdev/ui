<script lang="ts">
  import Dialog from '../Dialog/Dialog.svelte';
  import Toaster from './Toaster.svelte';
  let { open = false, toaster = false }: { open?: boolean; toaster?: boolean } = $props();
</script>

{#if toaster}<Toaster />{/if}
<Dialog {open} title="Settings">One</Dialog>
