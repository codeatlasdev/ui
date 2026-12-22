<script lang="ts">
  // PageShell's companion `<aside>`, and with `asideStacked="sheet"` the Sheet that holds its content while there is no
  // room beside the page body. Whether there is room is read from the stylesheet (the container query shows the aside),
  // so the breakpoint has one home. Internal to PageShell; its classes are PageShell's (page-shell.css).
  import type { Snippet } from 'svelte';
  import { scrollFocusable } from '../../actions/scroll-focusable.js';
  import { devWarn } from '../../utils/dev-warn.js';
  import Sheet from '../Sheet/Sheet.svelte';

  interface Props {
    aside: Snippet;
    label: string;
    /** The app named it (`asideLabel`), so the button does not read "Page sidebar". */
    named: boolean;
    sheet: boolean;
    /** No room beside the content: the button in the header opens the sheet. */
    stacked: boolean;
    open: boolean;
  }

  let { aside, label, named, sheet, stacked = $bindable(), open = $bindable() }: Props = $props();

  /** The observer is silent for an element that starts hidden, so the first read is direct. */
  function watchRoom(el: HTMLElement) {
    if (!sheet) return void (stacked = false);
    if (!named) devWarn('page-shell-aside-label', '<PageShell asideStacked="sheet"> has no `asideLabel`: it names the button that opens the aside. Pass what the aside holds, e.g. asideLabel="Preview".');
    const read = () => {
      stacked = getComputedStyle(el).display === 'none';
      if (!stacked) open = false;
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }
</script>

<aside class="ca-page-shell__aside" aria-label={label} data-stacked={sheet ? 'sheet' : undefined} {@attach scrollFocusable()} {@attach watchRoom}>
  {#if !stacked}{@render aside()}{/if}
</aside>
{#if stacked}
  <Sheet bind:open title={label}><div class="ca-page-shell__aside-sheet">{@render aside()}</div></Sheet>
{/if}
