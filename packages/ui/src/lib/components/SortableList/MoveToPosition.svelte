<script lang="ts">
  /**
   * Internal: the "Move to position…" dialog of `SortableList` (WCAG 2.5.7: a single-pointer alternative that scales to
   * a long list). Loaded when someone asks for it: most lists are only ever dragged.
   */
  import { untrack } from 'svelte';
  import { sortableList } from '../../i18n/groups/sortableList.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import Button from '../Button/Button.svelte';
  import Dialog from '../Dialog/Dialog.svelte';
  import TextField from '../TextField/TextField.svelte';

  interface Props {
    name: string;
    /** 0-based position of the row. */
    from: number;
    size: number;
    onmove: (to: number) => void;
  }

  let { name, from, size, onmove }: Props = $props();
  const t = useMessages(sortableList);
  const uid = $props.id();

  let open = $state(true);
  let typed = $state(untrack(() => String(from + 1)));
  const wanted = $derived(Number(typed));
  // A number input binds as a number: read it as text.
  const valid = $derived(String(typed).trim() !== '' && Number.isInteger(wanted) && wanted >= 1 && wanted <= size);

  // It stays mounted closed, so it can fade out; the list mounts a new one for the next question.
  const close = () => {
    open = false;
  };
</script>

<Dialog {open} onOpenChange={(o) => !o && close()} size="sm" title={t().sortableList.moveToPositionTitle(name)}>
  <form
    id="{uid}-position"
    onsubmit={(e) => {
      e.preventDefault();
      if (!valid) return;
      onmove(wanted - 1);
      close();
    }}
  >
    <TextField
      type="number"
      min={1}
      max={size}
      inputmode="numeric"
      label={t().sortableList.position}
      description={t().sortableList.positionHint(size)}
      bind:value={typed}
    />
  </form>
  {#snippet actions()}
    <Button variant="ghost" onclick={close}>{t().sortableList.cancel}</Button>
    <Button type="submit" form="{uid}-position" disabled={!valid}>{t().sortableList.moveConfirm}</Button>
  {/snippet}
</Dialog>
