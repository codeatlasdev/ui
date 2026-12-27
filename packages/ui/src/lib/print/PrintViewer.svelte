<script lang="ts">
  import '../components/layer-text.css';
  /**
   * PrintViewer: a full-screen preview of a document, with an options panel and a Print button. Printing (the
   * button, Mod+Enter or the browser's own command) writes only the document, not the app behind it.
   *
   *   <PrintViewer bind:open title="Invoice 1" pageWidth="210mm" {ready}>
   *     {#snippet panel()}<Switch label="Show totals" bind:checked={totals} />{/snippet}
   *     {#snippet document()}<Invoice {totals} />{/snippet}
   *   </PrintViewer>
   *
   * It is a modal `Dialog`, which the layer engine puts on `<body>`: the print sheet hides every other child of it.
   * The document is drawn on light paper in every theme. The sheet of paper and its margins are the browser's:
   * add your own `@page` rule to change them.
   */
  import { Printer } from '@lucide/svelte';
  import type { Snippet } from 'svelte';
  import type { HTMLDialogAttributes } from 'svelte/elements';
  import { scrollFocusable } from '../actions/scroll-focusable.js';
  import Button from '../components/Button/Button.svelte';
  import Dialog from '../components/Dialog/Dialog.svelte';
  import { printViewer } from '../i18n/groups/printViewer.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import { chain } from '../utils/chain.js';
  import './print-viewer.css';

  /** Other attributes go to the `<dialog>`. */
  interface Props extends Omit<HTMLDialogAttributes, 'children' | 'open' | 'title' | 'class' | 'role' | 'onclose' | 'oncancel'> {
    /** Bindable. */
    open?: boolean;
    /** Name of the document, shown in the header. Default: "Print preview". */
    title?: string;
    /** Width of the page, any CSS length. @default '210mm' */
    pageWidth?: string;
    /** `false` while the document is still loading: nothing prints from the button or the shortcut. @default true */
    ready?: boolean;
    /** What is printed. */
    document: Snippet;
    /** Options beside the preview (above it on a phone). Never printed. */
    panel?: Snippet;
    onOpenChange?: (open: boolean) => void;
    class?: string;
  }

  let {
    open = $bindable(false),
    title,
    pageWidth = '210mm',
    ready = true,
    document: sheet,
    panel,
    onOpenChange,
    class: className = '',
    ...rest
  }: Props = $props();

  const t = useMessages(printViewer);

  function print() {
    if (ready) window.print();
  }
  function onkeydown(e: KeyboardEvent) {
    if (e.key !== 'Enter' || !(e.metaKey || e.ctrlKey)) return;
    e.preventDefault();
    print();
  }
</script>

<Dialog
  {...rest}
  bind:open
  {onOpenChange}
  title={title ?? t().printViewer.title}
  class="ca-print-viewer {className}"
  onkeydown={chain(rest.onkeydown, onkeydown)}
>
  <div class={['ca-print-viewer__layout', { 'ca-print-viewer__layout--panel': panel }]}>
    {#if panel}
      <div class="ca-print-viewer__panel" role="group" aria-label={t().printViewer.options}>{@render panel()}</div>
    {/if}
    <div class="ca-print-viewer__stage" role="group" aria-label={t().printViewer.preview} {@attach scrollFocusable()}>
      <div class="ca-print-viewer__page" data-theme-scope="light" style:--ca-print-page-width={pageWidth}>
        {@render sheet()}
      </div>
    </div>
  </div>
  {#snippet actions()}
    <Button disabled={!ready} onclick={print}><Printer size={16} aria-hidden="true" />{t().printViewer.print}</Button>
  {/snippet}
</Dialog>
