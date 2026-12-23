<script lang="ts">
  import { AlertDialog, Button } from '@codeatlasdev/ui';
  import { Trash2 } from '@lucide/svelte';

  const key = 'PRJ-42';
  let deleted = $state(false);
</script>

<AlertDialog
  title="Delete {key}?"
  confirmLabel="Delete"
  cancelVariant="outlined"
  destructive
  typeToConfirm={key}
  confirmProps={{ 'data-testid': 'confirm-delete' }}
  onconfirm={() => { deleted = true; }}
>
  {#snippet triggerChild(props)}
    <Button {...props} variant="destructive">
      {#snippet leading()}<Trash2 size={14} />{/snippet}
      Delete {key}
    </Button>
  {/snippet}
  {#snippet description()}This removes <strong>3 linked records</strong> too and cannot be undone.{/snippet}
</AlertDialog>
{#if deleted}<span class="out" aria-live="polite">{key} deleted.</span>{/if}

<style>
  .out { font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
</style>
