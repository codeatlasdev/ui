<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { onMount } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { saveBar } from '../../i18n/groups/saveBar.js';
  import { announce } from '../../utils/announce.js';
  import { layers } from '../../stores/layers.svelte.js';
  import Button from '../Button/Button.svelte';
  import Kbd from '../Kbd/Kbd.svelte';
  import StickyActions from '../StickyActions/StickyActions.svelte';
  import './save-bar.css';
  const t = useMessages(saveBar);

  /**
   * SaveBar: the "unsaved changes" bar of a form that saves the whole record (#2490). It is there while `dirty`,
   * sticks to the bottom of what scrolls (above a `BottomNav` and the keyboard) and saves on Ctrl/⌘+S. Put it last
   * in the form's scroller.
   *
   *   <SaveBar {dirty} {saving} {error} onsave={save} ondiscard={reset} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class'> {
    /** There are unsaved edits: the bar shows. */
    dirty: boolean;
    /** A save is in flight: both buttons wait. */
    saving?: boolean;
    /** Why the last save failed; announced. */
    error?: string;
    onsave: () => void;
    /** Without it there is no Discard button. */
    ondiscard?: () => void;
    /** What the bar says. @default "Unsaved changes" */
    label?: string;
    /** Ctrl+S / ⌘S saves while dirty, instead of the browser's "Save page". @default true */
    shortcut?: boolean;
    class?: string;
  }

  let { dirty, saving = false, error, onsave, ondiscard, label, shortcut = true, class: className = '', ...rest }: Props = $props();

  const text = $derived(label ?? t().saveBar.unsaved);
  let mac = $state(false);
  onMount(() => (mac = /Mac|iP(hone|ad|od)/.test(navigator.platform)));

  let root = $state<HTMLElement | null>(null);

  $effect(() => {
    if (dirty) announce(text);
  });

  /** The bar goes with its buttons: focus goes back to where it came from, not to the top of the page. */
  function keepFocus(node: HTMLElement) {
    let from: HTMLElement | null = null;
    const enter = (e: FocusEvent) => {
      const before = e.relatedTarget as HTMLElement | null;
      if (before && !node.contains(before)) from = before;
    };
    node.addEventListener('focusin', enter);
    return () => {
      node.removeEventListener('focusin', enter);
      const to = from;
      if (to && node.contains(document.activeElement)) queueMicrotask(() => to.isConnected && to.focus({ preventScroll: true }));
    };
  }

  function onkeydown(e: KeyboardEvent) {
    if (!shortcut || !dirty || !(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 's') return;
    e.preventDefault();
    // A dialog over the form owns the keyboard.
    if (e.repeat || saving || layers.blocks(root)) return;
    // A field that commits on blur has not reported its last keystrokes to the form yet.
    const field = document.activeElement as HTMLElement | null;
    field?.blur();
    field?.focus({ preventScroll: true });
    onsave();
  }
</script>

<svelte:window {onkeydown} />

<StickyActions {...rest} show={dirty} class="ca-save-bar {className}">
  <div class="ca-save-bar__body" bind:this={root} {@attach keepFocus}>
    <div class="ca-save-bar__text">
      <span class="ca-save-bar__label">{text}</span>
      {#if error}<span class="ca-save-bar__error" role="alert">{error}</span>{/if}
    </div>
    {#if shortcut}<Kbd class="ca-save-bar__kbd" aria-hidden="true">{mac ? '⌘S' : 'Ctrl S'}</Kbd>{/if}
    <div class="ca-save-bar__actions">
      {#if ondiscard}<Button variant="ghost" disabled={saving} onclick={ondiscard}>{t().saveBar.discard}</Button>{/if}
      <Button variant="filled" loading={saving} aria-keyshortcuts={shortcut ? (mac ? 'Meta+S' : 'Control+S') : undefined} onclick={onsave}>{t().saveBar.save}</Button>
    </div>
  </div>
</StickyActions>
