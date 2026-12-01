<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import { editableSection } from '../../i18n/groups/editableSection.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import AlertDialog from '../AlertDialog/AlertDialog.svelte';
  import type { DirtyGuard } from './dirty-guard.svelte.js';

  /** The "Discard unsaved changes?" confirmation of a `createDirtyGuard`. Render it once, anywhere. */
  interface Props extends Omit<ComponentProps<typeof AlertDialog>, 'guard' | 'open' | 'title' | 'description' | 'confirmLabel' | 'cancelLabel' | 'destructive' | 'onconfirm' | 'oncancel' | 'children' | 'class'> {
    guard: DirtyGuard;
  }
  let { guard, ...rest }: Props = $props();
  const t = useMessages(editableSection);
</script>

<AlertDialog {...rest}
  bind:open={guard.open}
  title={t().editableSection.discardTitle}
  description={t().editableSection.discardBody}
  confirmLabel={t().editableSection.discard}
  cancelLabel={t().editableSection.keepEditing}
  destructive
  onconfirm={() => guard.discard()}
  oncancel={() => guard.stay()}
/>
