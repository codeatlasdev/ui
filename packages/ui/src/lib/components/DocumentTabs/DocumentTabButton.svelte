<script lang="ts">
  import { Pin, X } from '@lucide/svelte';
  import { documentTabs } from '../../i18n/groups/documentTabs.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import Spinner from '../Spinner/Spinner.svelte';
  import { canClose, type DocumentTab } from './document-tabs.js';

  // One tab of `DocumentTabs`. The close mark is pointer-only (`aria-hidden`, not a button): a button
  // inside `role="tab"` is a nested control. Keyboards close with Delete.
  interface Props {
    tab: DocumentTab;
    active: boolean;
    /** The strip has `onclose`. */
    closeable: boolean;
    draggable: boolean;
    /** The rename field lies over this tab: its content hides. */
    renaming: boolean;
    panelId?: string;
    hintId?: string;
    onselect: () => void;
    onclose: () => void;
    onrenamestart?: () => void;
  }

  let { tab, active, closeable, draggable, renaming, panelId, hintId, onselect, onclose, onrenamestart }: Props = $props();

  const t = useMessages(documentTabs);
  const closes = $derived(closeable && canClose(tab));
  const extra = $derived(
    [
      tab.pinned && t().documentTabs.pinned,
      tab.status === 'dirty' && t().documentTabs.unsaved,
      tab.status === 'busy' && t().documentTabs.busy,
    ]
      .filter(Boolean)
      .join(', ')
  );
  const onMark = (e: Event) => e.target instanceof Element && !!e.target.closest('.ca-doctab__close');
</script>

<button
  type="button"
  role="tab"
  class="ca-doctab"
  title={tab.title}
  aria-selected={active}
  aria-controls={panelId}
  aria-describedby={hintId}
  data-id={tab.id}
  data-dnd-item={draggable ? tab.id : undefined}
  data-state={active ? 'active' : 'inactive'}
  data-status={tab.status}
  data-pinned={tab.pinned ? '' : undefined}
  data-closable={closes ? '' : undefined}
  data-renaming={renaming ? '' : undefined}
  onclick={(e) => (closes && onMark(e) ? onclose() : onselect())}
  onmousedown={(e) => {
    // The middle button would start the platform's autoscroll.
    if (e.button === 1) e.preventDefault();
  }}
  onauxclick={(e) => {
    if (e.button !== 1 || !closes) return;
    e.preventDefault();
    onclose();
  }}
  ondblclick={(e) => {
    if (onrenamestart && !onMark(e)) onrenamestart();
  }}
  >
  {#if tab.icon}<span class="ca-doctab__icon" aria-hidden="true"><tab.icon /></span>{/if}
  <span class="ca-doctab__label">{tab.label}</span>{#if extra}<span class="ca-sr-only">, {extra}</span>{/if}
  <span class="ca-doctab__end" aria-hidden="true">
    {#if tab.status === 'busy'}<Spinner class="ca-doctab__busy" size="var(--ca-doctab-glyph)" role="presentation" />{/if}
    {#if tab.status === 'dirty'}<span class="ca-doctab__dot"></span>{/if}
    {#if closes}<span class="ca-doctab__close"><X /></span>{:else if tab.pinned}<span class="ca-doctab__pin"><Pin /></span>{/if}
  </span>
</button>
