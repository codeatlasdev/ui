<script lang="ts">
  // The panel of `EditableList` (internal): a side `Drawer` from 900px, a bottom `Sheet` below, with the first field
  // focused once it opens. One instance edits a row or a draft; `footer` holds the draft's Cancel and Save.
  import { onMount, type Snippet } from 'svelte';
  import Drawer from '../Drawer/Drawer.svelte';
  import Sheet from '../Sheet/Sheet.svelte';
  import { mediaBelow } from '../Layout/breakpoints.js';

  interface Props {
    open: boolean;
    title: string;
    onclose: () => void;
    footer?: Snippet;
    children: Snippet;
  }

  let { open, title, onclose, footer, children }: Props = $props();

  // Server and first render are the side panel (closed: nothing to mismatch).
  let narrow = $state(false);
  onMount(() => {
    const mq = matchMedia(mediaBelow('md'));
    const sync = () => (narrow = mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  });

  // The first field takes focus once the panel is open (a dialog would pick its close button).
  const focusFirst = (node: HTMLElement) => {
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() =>
        node.querySelector<HTMLElement>('input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [role=combobox]')?.focus()
      );
    });
    return () => cancelAnimationFrame(frame);
  };
</script>

{#snippet body()}
  {#if open}<div class="ca-editable-list__panel" {@attach focusFirst}>{@render children()}</div>{/if}
{/snippet}

{#if narrow}
  <Sheet {open} {title} {onclose} {footer}>{@render body()}</Sheet>
{:else}
  <Drawer {open} {title} onOpenChange={(o) => !o && onclose()} actions={footer}>{@render body()}</Drawer>
{/if}

