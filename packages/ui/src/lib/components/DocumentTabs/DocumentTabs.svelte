<script lang="ts">
  import { tick, untrack, type Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { documentTabs } from '../../i18n/groups/documentTabs.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { type Dnd, useDnd } from '../../primitives/dnd.svelte.js';
  import { rovingFocus } from '../../primitives/roving.js';
  import { announce } from '../../utils/announce.js';
  import DndLayer from '../DragAndDrop/DndLayer.svelte';
  import DocumentTabButton from './DocumentTabButton.svelte';
  import DocumentTabsMenu from './DocumentTabsMenu.svelte';
  import DocumentTabRename from './DocumentTabRename.svelte';
  import * as rules from './document-tabs.js';
  import type { DocumentTab, DocumentTabsMove, DocumentTabsReorder } from './document-tabs.js';
  import { stripScroll } from './strip-scroll.js';
  import './document-tabs.css';

  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'onselect' | 'onclose'> {
    /** Open documents, pinned ones first. The strip never changes this array: apply each callback to it. */
    tabs: DocumentTab[];
    /** Bindable. Id of the selected tab. */
    value?: string;
    /** Accessible name of the tablist. */
    label: string;
    onselect?: (id: string) => void;
    /** The X, the middle click or Delete. Closing the selected tab first selects its neighbour. */
    onclose?: (id: string) => void;
    /** A drag or Alt+arrows moved a tab inside this strip. */
    onreorder?: (move: DocumentTabsReorder) => void;
    /** A tab from another strip of the same `group` landed here (called on the receiving strip). */
    onmove?: (move: DocumentTabsMove) => void;
    /** Double click or F2 edits the name in place; Enter or leaving the field confirms, Escape cancels. */
    onrename?: (id: string, label: string) => void;
    /** `automatic`: the arrows select. `manual`: they only move focus, Enter or Space selects. @default 'automatic' */
    activation?: 'automatic' | 'manual';
    /** `menu` adds an "All tabs" menu while the strip overflows. Both scroll. @default 'scroll' */
    overflow?: 'scroll' | 'menu';
    /** A shared `useDnd()` engine: strips (and the app's split drop zones) on one engine exchange tabs. */
    dnd?: Dnd;
    /** Strips with the same group exchange tabs. Default: this strip only. */
    group?: string;
    /** This strip's id in `onmove` events and drop events. Default: a generated one. */
    stripId?: string;
    /** Id of the panel a tab controls (`aria-controls`). */
    panelId?: (id: string) => string;
    /** Buttons after the tabs (new tab, split), outside the scrolling area so overflow never hides them. */
    actions?: Snippet;
    class?: string;
  }

  let {
    tabs, value = $bindable(), label, onselect, onclose, onreorder, onmove, onrename,
    activation = 'automatic', overflow = 'scroll', dnd: shared, group, stripId, panelId, actions,
    class: className = '', ...rest
  }: Props = $props();

  const t = useMessages(documentTabs);
  const uid = $props.id();
  const strip = $derived(stripId ?? uid);
  const own = !untrack(() => shared);
  const dnd = untrack(() => shared) ?? useDnd();
  let root = $state<HTMLElement>();
  let list = $state<HTMLElement>();
  let renaming = $state<{ id: string; label: string; x: number; width: number } | null>(null);
  let overflowing = $state(false);
  const hint = $derived(
    [onclose && t().documentTabs.hintClose, onreorder && t().documentTabs.hintMove, onrename && t().documentTabs.hintRename]
      .filter(Boolean)
      .join(' ')
  );

  const tabEl = (id: string) => list?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`);
  /** After a close, a move or a rename the focused node is gone: put focus on `id`, never steal it from elsewhere. */
  async function refocus(id: string | undefined) {
    await tick();
    const lost = !document.activeElement || document.activeElement === document.body;
    if (id && lost) tabEl(id)?.focus();
  }

  function select(id: string) {
    if (id === value) return;
    value = id;
    onselect?.(id);
  }

  function close(id: string) {
    const tab = tabs.find((x) => x.id === id);
    if (!tab || !onclose || !rules.canClose(tab)) return;
    const next = rules.neighbour(tabs, id);
    if (value === id && next) select(next);
    onclose(id);
    refocus(next);
  }

  function step(id: string, dir: 1 | -1) {
    const from = tabs.findIndex((x) => x.id === id);
    const tab = tabs[from];
    const to = rules.clampIndex(tabs, from + dir, !!tab.pinned);
    if (to === from || !onreorder) return;
    const total = tabs.length;
    onreorder({ id, from, to });
    announce(t().documentTabs.moved(tab.label, to + 1, total));
    refocus(id);
  }

  // The field lies over the tab, outside the tablist (a tablist owns tabs only).
  function rename(id: string) {
    const el = tabEl(id);
    const tab = tabs.find((x) => x.id === id);
    if (!el || !tab || !root) return;
    el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    const box = el.getBoundingClientRect();
    renaming = { id, label: tab.label, x: box.left - root.getBoundingClientRect().left, width: box.width };
  }

  function renamed(id: string, next: string | null) {
    renaming = null;
    const name = next?.trim();
    if (name && name !== tabs.find((x) => x.id === id)?.label) onrename?.(id, name);
    refocus(id);
  }

  function onkeydown(e: KeyboardEvent & { currentTarget: HTMLElement }) {
    const id = e.target instanceof Element ? e.target.closest<HTMLElement>('[role="tab"]')?.dataset.id : undefined;
    const action = id && rules.stripKey(e, getComputedStyle(e.currentTarget).direction === 'rtl');
    if (!id || !action || (action === 'rename' && !onrename)) return;
    e.preventDefault();
    if (action === 'close') close(id);
    else if (action === 'rename') rename(id);
    else step(id, action === 'forward' ? 1 : -1);
  }

  $effect(() => {
    const id = value;
    if (id) untrack(() => tabEl(id))?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  });
</script>

{#if own}<DndLayer {dnd} />{/if}
<div {...rest} bind:this={root} class="ca-doctabs {className}">
  <div class="ca-doctabs__scroll" {@attach (el) => stripScroll(el, overflow === 'menu' ? (v) => (overflowing = v) : undefined)}>
    <!-- The tabs are the stops (roving tabindex), never the tablist. -->
    <!-- svelte-ignore a11y_interactive_supports_focus -->
    <div
      bind:this={list}
      role="tablist"
      aria-label={label}
      class="ca-doctabs__list"
      {onkeydown}
      {@attach (el) =>
        rovingFocus(el, {
          selector: '[role="tab"]',
          orientation: 'horizontal',
          onMove: (tab) => {
            if (activation === 'automatic' && tab.dataset.id) select(tab.dataset.id);
          },
        })}
      {@attach dnd.sortable(() => ({
        id: strip,
        group: group ?? strip,
        label,
        axis: 'x',
        liftKeys: [],
        disabled: !onreorder && !onmove,
        getItems: () => tabs.map((x) => x.id),
        getLabel: (id) => tabs.find((x) => x.id === id)?.label ?? id,
        onDrop: (e) => {
          const r = rules.dropResult(tabs, strip, e);
          if (r && 'move' in r) onmove?.(r.move);
          else if (r) onreorder?.(r.reorder);
        },
      }))}
    >
      {#each tabs as tab (tab.id)}
        <DocumentTabButton
          {tab}
          active={tab.id === value}
          closeable={!!onclose}
          draggable={!!(onreorder || onmove)}
          renaming={renaming?.id === tab.id}
          panelId={panelId?.(tab.id)}
          hintId={hint ? `${uid}-hint` : undefined}
          onselect={() => select(tab.id)}
          onclose={() => close(tab.id)}
          onrenamestart={onrename ? () => rename(tab.id) : undefined}
        />
      {/each}
    </div>
  </div>
  {#if renaming}
    {@const { id, ...field } = renaming}
    <DocumentTabRename {...field} onend={(next) => renamed(id, next)} />
  {/if}
  {#if overflow === 'menu' && overflowing}<DocumentTabsMenu {tabs} onselect={select} />{/if}
  {#if actions}<div class="ca-doctabs__actions">{@render actions()}</div>{/if}
  {#if hint}<p id="{uid}-hint" class="ca-sr-only">{hint}</p>{/if}
</div>
