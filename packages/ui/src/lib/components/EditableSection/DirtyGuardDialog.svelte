<script lang="ts">
  import { editableSection } from '../../i18n/groups/editableSection.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import AlertDialog from '../AlertDialog/AlertDialog.svelte';
  import type { DirtyGuard } from './dirty-guard.svelte.js';

  /** The "Discard unsaved changes?" confirmation of a `createDirtyGuard`. Render it once, anywhere. */
  interface Props {
    guard: DirtyGuard;
  }
  let { guard }: Props = $props();
  const t = useMessages(editableSection);
</script>

<AlertDialog
  bind:open={guard.open}
  title={t().editableSection.discardTitle}
  description={t().editableSection.discardBody}
  confirmLabel={t().editableSection.discard}
  cancelLabel={t().editableSection.keepEditing}
  destructive
  onconfirm={() => guard.discard()}
  oncancel={() => guard.stay()}
/>
