<script lang="ts">
  import AlertDialog from "./AlertDialog.svelte";
  let { onrow, onconfirm, typeToConfirm }: { onrow: () => void; onconfirm: () => void; typeToConfirm?: string } = $props();
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div onclick={onrow}>
  <AlertDialog id="remove-machine" title="Delete machine?" confirmLabel="Delete" {typeToConfirm} {onconfirm}>
    {#snippet triggerChild(props)}<button {...props}>Remove</button>{/snippet}
  </AlertDialog>
</div>
