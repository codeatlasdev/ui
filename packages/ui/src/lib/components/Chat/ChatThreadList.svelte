<script lang="ts">
  import { untrack } from 'svelte';
  import { Check, LoaderCircle, Pencil, Plus, Trash2 } from '@lucide/svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { aiChat } from '../../i18n/groups/aiChat.js';
  import { announce } from '../../utils/announce.js';
  import AlertDialog from '../AlertDialog/AlertDialog.svelte';
  import Button from '../Button/Button.svelte';
  import IconButton from '../Button/IconButton.svelte';
  import ConversationItem from '../ConversationItem/ConversationItem.svelte';
  import SearchField from '../SearchField/SearchField.svelte';
  import VirtualList from '../VirtualList/VirtualList.svelte';
  import type { ChatThread } from './chat.js';
  const t = useMessages(aiChat);

  /**
   * ChatThreadList: the conversations of a chat, grouped under Today, Yesterday and Earlier (keep the
   * list newest first), each row a `ConversationItem` with `aria-current` on the active one. Arrow keys,
   * Home and End move focus between rows and Enter opens. Above `virtualizeAbove` rows (100) it renders
   * through `VirtualList`, so 500 conversations keep a few dozen rows in the DOM.
   *
   * While `running` names a conversation that is answering, the other rows are disabled and the running
   * one reads "Responding", announced once. `searchable` adds a debounced search box; `onrename` and
   * `ondelete` add a pencil and a bin to every row, and delete asks first.
   *
   * Usage:
   *   <ChatThreadList {threads} activeId={id} running={streamingId} onselect={open} onnew={create} searchable />
   */
  interface Props {
    threads: readonly ChatThread[];
    activeId?: string;
    /** Id of the thread that is answering now. */
    running?: string;
    onselect?: (id: string) => void;
    /** Shows the New chat button. */
    onnew?: () => void;
    onrename?: (id: string, title: string) => void;
    ondelete?: (id: string) => void;
    searchable?: boolean;
    /** Rows above which the list is virtualized. Default 100. */
    virtualizeAbove?: number;
    /** Height of the scrolling area when virtualized (any CSS length). Default `24rem`. */
    height?: string;
    /** Name of the list. Default: localized "Conversations". */
    label?: string;
    class?: string;
  }
  let {
    threads,
    activeId,
    running,
    onselect,
    onnew,
    onrename,
    ondelete,
    searchable = false,
    virtualizeAbove = 100,
    height = '24rem',
    label,
    class: className = '',
  }: Props = $props();

  type Entry = { kind: 'group'; key: string; label: string } | { kind: 'thread'; key: string; thread: ChatThread };

  let query = $state('');
  let editing = $state<string | null>(null);
  let draft = $state('');
  let removing = $state<ChatThread | null>(null);
  let removeOpen = $state(false);
  let list = $state<HTMLElement>();

  const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

  const entries = $derived.by<Entry[]>(() => {
    const q = query.trim().toLowerCase();
    const today = dayStart(new Date());
    const buckets: Record<'today' | 'yesterday' | 'earlier', ChatThread[]> = { today: [], yesterday: [], earlier: [] };
    for (const th of threads) {
      if (q && !(th.title || t().aiChat.threads.untitled).toLowerCase().includes(q)) continue;
      const at = th.updatedAt === undefined ? Number.NEGATIVE_INFINITY : dayStart(new Date(th.updatedAt));
      buckets[at >= today ? 'today' : at >= today - 86_400_000 ? 'yesterday' : 'earlier'].push(th);
    }
    const out: Entry[] = [];
    for (const g of ['today', 'yesterday', 'earlier'] as const) {
      if (buckets[g].length === 0) continue;
      out.push({ kind: 'group', key: `g:${g}`, label: t().aiChat.threads[g] });
      for (const thread of buckets[g]) out.push({ kind: 'thread', key: `t:${thread.id}`, thread });
    }
    return out;
  });
  const rows = $derived(entries.length - entries.filter((e) => e.kind === 'group').length);

  // "Responding" is spoken when a conversation starts answering, not on every re-render.
  let announced: string | undefined;
  $effect(() => {
    const id = running;
    if (id === announced) return;
    announced = id;
    if (id) untrack(() => announce(t().aiChat.threads.responding));
  });

  function start(th: ChatThread) {
    editing = th.id;
    draft = th.title;
  }

  function commit(th: ChatThread) {
    const next = draft.trim();
    editing = null;
    if (next && next !== th.title) onrename?.(th.id, next);
  }

  function focusOnMount(node: HTMLInputElement) {
    node.focus();
    node.select();
  }

  function keydown(e: KeyboardEvent) {
    if (!list || (e.target as HTMLElement).closest('input, [role="search"]')) return;
    const rowsEls = [...list.querySelectorAll<HTMLElement>('.ca-conversation:not(:disabled):not([aria-disabled="true"])')];
    const at = rowsEls.indexOf(document.activeElement as HTMLElement);
    if (at < 0) return;
    const next = e.key === 'ArrowDown' ? at + 1 : e.key === 'ArrowUp' ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? rowsEls.length - 1 : null;
    if (next === null) return;
    rowsEls[Math.max(0, Math.min(rowsEls.length - 1, next))]?.focus();
    e.preventDefault();
  }
</script>

{#snippet entry(e: Entry)}
  {#if e.kind === 'group'}
    <h3 class="ca-threads__group">{e.label}</h3>
  {:else}
    {@const th = e.thread}
    <div class="ca-threads__row">
      {#if editing === th.id}
        <div class="ca-threads__edit">
          <input
            class="ca-threads__input"
            aria-label={t().aiChat.threads.renameField}
            bind:value={draft}
            {@attach focusOnMount}
            onkeydown={(ev) => {
              if (ev.key === 'Enter') commit(th);
              else if (ev.key === 'Escape') { ev.stopPropagation(); editing = null; }
            }}
          />
          <IconButton size="sm" variant="ghost" tone="neutral" aria-label={t().aiChat.threads.renameField} onclick={() => commit(th)}><Check size={16} stroke-width={2} /></IconButton>
        </div>
      {:else}
        <ConversationItem
          title={th.title || t().aiChat.threads.untitled}
          preview={running === th.id ? t().aiChat.threads.responding : undefined}
          active={th.id === activeId}
          disabled={!!running && running !== th.id}
          onclick={() => onselect?.(th.id)}
        >
          {#snippet previewIcon()}{#if running === th.id}<span class="ca-threads__spin"><LoaderCircle size={14} stroke-width={2} aria-hidden="true" /></span>{/if}{/snippet}
        </ConversationItem>
        {#if (onrename || ondelete) && !running}
          <div class="ca-threads__actions">
            {#if onrename}
              <IconButton size="sm" variant="ghost" tone="neutral" aria-label={t().aiChat.threads.rename(th.title || t().aiChat.threads.untitled)} onclick={() => start(th)}><Pencil size={14} stroke-width={2} /></IconButton>
            {/if}
            {#if ondelete}
              <IconButton size="sm" variant="ghost" tone="neutral" aria-label={t().aiChat.threads.remove(th.title || t().aiChat.threads.untitled)} onclick={() => { removing = th; removeOpen = true; }}><Trash2 size={14} stroke-width={2} /></IconButton>
            {/if}
          </div>
        {/if}
      {/if}
    </div>
  {/if}
{/snippet}

<div class="ca-threads {className}">
  {#if onnew}
    <Button variant="outlined" fullWidth onclick={onnew}>
      {#snippet leading()}<Plus size={16} stroke-width={2} aria-hidden="true" />{/snippet}
      {t().aiChat.threads.new}
    </Button>
  {/if}
  {#if searchable}
    <SearchField label={t().aiChat.threads.search} onsearch={(q) => (query = q)} count={query ? rows : undefined} />
  {/if}
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div bind:this={list} class="ca-threads__body" role="presentation" onkeydown={keydown}>
    {#if entries.length === 0}
      <p class="ca-threads__none">{t().aiChat.threads.none}</p>
    {:else if rows > virtualizeAbove}
      <VirtualList items={entries} getKey={(e) => e.key} label={label ?? t().aiChat.threads.label} {height} estimateSize={(e) => (e.kind === 'group' ? 32 : 56)}>
        {#snippet item(e)}{@render entry(e)}{/snippet}
      </VirtualList>
    {:else}
      <ul class="ca-threads__list" aria-label={label ?? t().aiChat.threads.label}>
        {#each entries as e (e.key)}<li>{@render entry(e)}</li>{/each}
      </ul>
    {/if}
  </div>
</div>

<AlertDialog
  bind:open={removeOpen}
  title={t().aiChat.threads.removeTitle}
  description={t().aiChat.threads.removeBody}
  confirmLabel={t().aiChat.threads.removeConfirm}
  destructive
  onconfirm={() => {
    if (removing) ondelete?.(removing.id);
  }}
/>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-threads { display: flex; flex-direction: column; gap: var(--ca-space-2); min-inline-size: 0; }
    .ca-threads__list { margin: 0; padding: 0; list-style: none; }
    .ca-threads__group {
      margin: 0;
      padding: var(--ca-space-2) var(--ca-space-3) var(--ca-space-1);
      color: var(--ca-text-secondary);
      font-size: var(--ca-font-size-caption);
      font-weight: var(--ca-font-weight-semibold);
    }
    .ca-threads__none { margin: 0; padding: var(--ca-space-4); color: var(--ca-text-secondary); text-align: center; }
    .ca-threads__row { position: relative; }
    .ca-threads__actions {
      position: absolute;
      inset-block: 0;
      inset-inline-end: var(--ca-space-1);
      display: flex;
      align-items: center;
    }
    /* Keyboard and touch always reach them; a mouse sees them when the row is hovered or holds focus. */
    @media (hover: hover) and (pointer: fine) {
      .ca-threads__actions { opacity: 0; }
      .ca-threads__row:hover .ca-threads__actions,
      .ca-threads__row:focus-within .ca-threads__actions { opacity: 1; }
    }
    .ca-threads__edit { display: flex; align-items: center; gap: var(--ca-space-1); padding: var(--ca-space-2) var(--ca-space-3); }
    .ca-threads__input {
      flex: 1;
      min-inline-size: 0;
      padding: var(--ca-space-1-5) var(--ca-space-2);
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      border-radius: var(--ca-radius-sm);
      background: transparent;
      color: var(--ca-text-primary);
      font: inherit;
    }
    .ca-threads__spin { display: inline-flex; animation: ca-threads-spin var(--ca-duration-spin) linear infinite; }
    @keyframes ca-threads-spin { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .ca-threads__spin { animation: none; } }
}
</style>
