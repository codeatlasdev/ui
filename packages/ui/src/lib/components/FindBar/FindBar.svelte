<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { tick, untrack } from 'svelte';
  import { ChevronDown, ChevronUp, X } from '@lucide/svelte';
  import { findBar } from '../../i18n/groups/findBar.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { announce } from '../../utils/announce.js';
  import { isApplePlatform } from '../../utils/shortcut.js';
  import IconButton from '../Button/IconButton.svelte';
  import { paintMatches } from './find-highlight.js';
  import './find-highlight.css';
  import { findRanges } from './find-text.js';

  /**
   * FindBar: find in a long view. It counts and walks the matches in `texts` (rows a windowed list has not
   * mounted count too) and highlights them in `container` without changing its DOM, ignoring case and accents.
   * Mod+F with the focus in the container opens it; Enter and Shift+Enter move; Escape closes only the bar.
   * Put `data-ca-find-key={key}` on each row to draw the current match apart.
   *
   * Usage:
   *   <FindBar {texts} container={scroller} onjump={(key) => list.scrollToKey(key)} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
    /** The searchable text of each row, in order, mounted or not. */
    texts: readonly { key: string | number; text: string }[];
    /** The element the rows are drawn in: where matches are highlighted and Mod+F is taken. */
    container?: HTMLElement | null;
    /** Brings a row into view: `(key) => list.scrollToKey(key)`. */
    onjump?: (key: string | number) => unknown;
    /** Bindable. */
    open?: boolean;
    class?: string;
  }
  let { texts, container, onjump, open = $bindable(false), class: className = '', ...rest }: Props = $props();

  const t = useMessages(findBar);
  let root = $state<HTMLElement>();
  let field = $state<HTMLInputElement>();
  let query = $state('');
  let index = $state(0);

  /** Every match in order: its row and which of that row's matches it is. */
  const matches = $derived(open ? texts.flatMap(({ key, text }) => findRanges(text, query).map((_, nth) => ({ key, nth }))) : []);
  const at = $derived(Math.min(index, matches.length - 1));
  const status = $derived(!query.trim() ? '' : matches.length ? t().findBar.count(at + 1, matches.length) : t().findBar.none);
  $effect(() => {
    if (status) announce(status);
  });

  let opener: HTMLElement | null = null;
  async function show() {
    if (!open) opener = document.activeElement as HTMLElement | null;
    open = true;
    await tick();
    field?.focus();
    field?.select();
  }
  function close() {
    open = false;
    opener?.focus();
  }

  let current: Range | undefined;
  /** Jumps to match `i` and scrolls its own line into view, for a row taller than the view. */
  async function go(i: number) {
    if (!matches.length) return;
    index = (i + matches.length) % matches.length;
    await onjump?.(matches[index].key);
    await tick();
    current?.startContainer.parentElement?.scrollIntoView({ block: 'nearest' });
  }
  $effect(() => {
    query;
    untrack(() => void go(0));
  });

  // Repaint when the match changes and when rows mount, unmount or grow.
  $effect(() => {
    const scope = container;
    const q = query;
    const match = matches[at];
    if (!open || !scope) return;
    let painted: ReturnType<typeof paintMatches> | undefined;
    const paint = () => {
      painted?.clear();
      painted = paintMatches(scope, q, match && { key: String(match.key), nth: match.nth }, root ?? null);
      current = painted.current;
    };
    paint();
    const observer = new MutationObserver((records) => {
      if (records.some((r) => !root?.contains(r.target))) paint();
    });
    observer.observe(scope, { childList: true, characterData: true, subtree: true });
    return () => {
      observer.disconnect();
      painted?.clear();
    };
  });

  // Capture phase of the window: the Escape is taken before a dialog's layer, which skips a prevented one.
  $effect(() => {
    const onkey = (e: KeyboardEvent) => {
      const target = e.target as Node;
      const inside = !!root?.contains(target) || !!container?.contains(target);
      if (!inside || e.defaultPrevented) return;
      if (e.key === 'Escape' && open) {
        e.preventDefault();
        e.stopPropagation();
        close();
      } else if (e.key.toLowerCase() === 'f' && (isApplePlatform() ? e.metaKey : e.ctrlKey) && !e.altKey && !e.shiftKey) {
        e.preventDefault();
        void show();
      }
    };
    window.addEventListener('keydown', onkey, true);
    return () => window.removeEventListener('keydown', onkey, true);
  });

  function onkeydown(e: KeyboardEvent) {
    if (e.key !== 'Enter' || e.isComposing) return;
    e.preventDefault();
    void go(at + (e.shiftKey ? -1 : 1));
  }
</script>

{#if open}
  <div {...rest} bind:this={root} class="ca-find {className}" role="search" aria-label={t().findBar.label}>
    <input bind:this={field} bind:value={query} class="ca-find__input" type="text" enterkeyhint="search" autocomplete="off" aria-label={t().findBar.label} placeholder={t().findBar.label} {onkeydown} />
    <span class="ca-find__count">{status}</span>
    <IconButton size="sm" variant="ghost" tone="neutral" aria-label={t().findBar.previous} disabled={!matches.length} onclick={() => go(at - 1)}><ChevronUp size={16} stroke-width={2} /></IconButton>
    <IconButton size="sm" variant="ghost" tone="neutral" aria-label={t().findBar.next} disabled={!matches.length} onclick={() => go(at + 1)}><ChevronDown size={16} stroke-width={2} /></IconButton>
    <IconButton size="sm" variant="ghost" tone="neutral" aria-label={t().findBar.close} onclick={close}><X size={16} stroke-width={2} /></IconButton>
  </div>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-find {
      display: flex;
      align-items: center;
      gap: var(--ca-space-1);
      min-inline-size: 0;
      padding: var(--ca-space-1) var(--ca-space-2);
      border: var(--ca-border-width) solid var(--ca-outline-default);
      border-radius: var(--ca-radius-md);
      background: var(--ca-surface-overlay);
      color: var(--ca-text-primary);
    }
    .ca-find__input {
      flex: 1;
      min-inline-size: 0;
      min-block-size: var(--ca-space-8);
      padding-inline: var(--ca-space-2);
      border: 0;
      background: transparent;
      color: inherit;
      font: inherit;
      font-size: var(--ca-input-font-size);
    }
    .ca-find__count { color: var(--ca-text-secondary); font-size: var(--ca-font-size-caption); font-variant-numeric: tabular-nums; white-space: nowrap; }
    @media (forced-colors: active) {
      .ca-find { border-color: CanvasText; }
    }
}
</style>
