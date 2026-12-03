<script lang="ts">
  import { chain } from '../../utils/chain.js';
  import type { HTMLAttributes } from 'svelte/elements';
  import { onDestroy, tick, untrack } from 'svelte';
  import type { Snippet } from 'svelte';
  import { ArrowUp, Paperclip, Square } from '@lucide/svelte';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import { composer as composerMessages } from '../../i18n/groups/composer.js';
  import { announce } from '../../utils/announce.js';
  import { uid } from '../../utils/index.js';
  import { keyboardAware as keyboardAwareAction } from '../../actions/keyboard-aware.js';
  import { viewport } from '../../stores/viewport.svelte.js';
  import FloatingLayer from '../Popover/FloatingLayer.svelte';
  import ComposerAttachment from './ComposerAttachment.svelte';
  import { caretRect } from './caret.js';
  import { formatBytes } from '../../utils/format.js';
  import {
    applyTrigger,
    clearDraft,
    createTypingThrottle,
    filterFiles,
    findTrigger,
    readDraft,
    sendsOn,
    writeDraft,
    type ComposerSuggestion,
    type ComposerTrigger,
    type FileRejection,
    type FoundTrigger,
  } from './composer.js';
  const t = useMessages(composerMessages);
  const locale = useLocale();

  /**
   * MessageComposer: the field that writes a chat message, built from parts. Auto-grows to `maxRows` and then
   * scrolls; one row `[leading] [attach] [field] [trailing] [send]` with the send button level with the bottom of
   * the field however tall it grows. Sending: `sendOn` `enter` (Enter sends, Shift+Enter breaks the line),
   * `mod-enter` (Ctrl or Cmd+Enter sends, Enter breaks the line) or `auto`, the default: Enter sends, unless a soft
   * keyboard is open (the visual viewport shrank, or the VirtualKeyboard API reports one), where Enter breaks the
   * line and the button sends. Enter that confirms an IME composition never sends. `aria-keyshortcuts` says which.
   *
   * `draftKey` keeps the text per conversation in local storage (debounced, versioned, dropped on send and by
   * `clearDrafts()`); switching the key swaps the text. `triggers` open a caret-anchored list of suggestions
   * (`@` mentions, `:` emoji, `/` templates) with listbox semantics and keyboard control. Files pasted, dropped or
   * attached land in the bindable `files`, checked against `accept`, `maxSize` and `maxFiles`. `banner` (a
   * `ComposerReply`) and the attachment strip grow open above the row, which stays where it is. While `streaming`
   * the send button becomes a stop button (`onstop`). It keeps itself above the on-screen keyboard.
   *
   * Usage:
   *   <MessageComposer bind:value {onsend} draftKey={channel.id} maxLength={4000} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'placeholder' | 'class' | 'role' | 'aria-label'> {
    /** Bindable. The text. Cleared after a send. */
    value?: string;
    /** Bindable. The files waiting to be sent (pasted, dropped, attached). Cleared after a send. */
    files?: File[];
    /** Characters allowed. Shows an `n/max` counter and stops typing at the limit. */
    maxLength?: number;
    /** Rows the field grows to before it scrolls. */
    maxRows?: number;
    /** `enter`, `mod-enter` or `auto` (see above). */
    sendOn?: 'enter' | 'mod-enter' | 'auto';
    /** Send pressed or the shortcut used. Receives the trimmed text and the files. Not called for an empty message. */
    onsend?: (text: string, files: File[]) => void;
    /** The person is typing: at once, then at most every `typingEvery` ms while they keep going. */
    ontyping?: () => void;
    /** Minimum gap between `ontyping` calls, in ms. */
    typingEvery?: number;
    /** Keep the text per key (a conversation id) in local storage. */
    draftKey?: string;
    /** Cannot send now. The field is read-only and the reason (when given) is shown and linked to it. */
    disabled?: boolean;
    /** Visible text saying why (`disabled`), for example "You cannot write here". */
    disabledReason?: string;
    /** A reply is being written by someone else (an assistant): the send button becomes a stop button. */
    streaming?: boolean;
    /** The stop button was pressed. Needs `streaming`. */
    onstop?: () => void;
    /** Autocomplete lists. */
    triggers?: readonly ComposerTrigger[];
    /** Placeholder, and by default the accessible name. */
    placeholder?: string;
    /** Accessible name of the field. Default a localized "Message". */
    label?: string;
    /** File types allowed (the `accept` of a file input: `image/*,.pdf`). */
    accept?: string;
    /** Largest file in bytes. */
    maxSize?: number;
    /** Most files at once. */
    maxFiles?: number;
    /** Draw an attach button that opens the file picker. */
    attach?: boolean;
    /** Files were refused (type, size or count). The composer also announces them. */
    onfilesrejected?: (rejected: FileRejection[]) => void;
    /** Escape in the field (with no list open): clear the reply banner or cancel an edit. */
    onescape?: () => void;
    /** ArrowUp in an empty field: edit the last message. */
    oneditlast?: () => void;
    /** Pad the bottom by the on-screen keyboard (`keyboardAware`). Default true. */
    keyboardAware?: boolean;
    /** Above the row: a `ComposerReply`. */
    banner?: Snippet;
    /** In the attachment strip, after the files: uploads you track yourself (`ComposerAttachment`). */
    attachments?: Snippet;
    /** Before the field (a "+" tools menu). */
    leading?: Snippet;
    /** After the field, before send (an `EmojiButton`). */
    trailing?: Snippet;
    /** The suggestion row. Default: the label, and the hint after it. */
    option?: Snippet<[ComposerSuggestion]>;
    class?: string;
  }
  let {
    value = $bindable(''),
    files = $bindable([]),
    maxLength,
    maxRows = 8,
    sendOn = 'auto',
    onsend,
    ontyping,
    typingEvery = 8000,
    draftKey,
    disabled = false,
    disabledReason,
    streaming = false,
    onstop,
    triggers = [],
    placeholder,
    label,
    accept,
    maxSize,
    maxFiles,
    attach = false,
    onfilesrejected,
    onescape,
    oneditlast,
    keyboardAware = true,
    banner,
    attachments,
    leading,
    trailing,
    option,
    class: className = '',
    ...rest
  }: Props = $props();

  const id = uid('composer');
  let root = $state<HTMLElement | null>(null);
  let field = $state<HTMLTextAreaElement | null>(null);
  let picker = $state<HTMLInputElement | null>(null);
  let caretEl = $state<HTMLElement | null>(null);

  // ── Send mode ───────────────────────────────────────────────────────────────
  const softKeyboard = () => {
    const vk = (navigator as Navigator & { virtualKeyboard?: { boundingRect: DOMRect } }).virtualKeyboard;
    return viewport.keyboardInset > 0 || (vk?.boundingRect?.height ?? 0) > 0;
  };
  const mode = (): 'enter' | 'mod-enter' => (sendOn === 'auto' ? (softKeyboard() ? 'mod-enter' : 'enter') : sendOn);
  /** What `aria-keyshortcuts` says; refreshed when the field takes focus, where the keyboard may just have opened. */
  let shown = $state<'enter' | 'mod-enter'>(untrack(() => (sendOn === 'auto' ? 'enter' : sendOn)));
  const syncMode = () => (shown = mode());
  $effect(() => {
    sendOn;
    viewport.keyboardInset;
    untrack(syncMode);
  });

  // ── Draft ───────────────────────────────────────────────────────────────────
  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  let prevKey: string | undefined;
  let mounted = false;
  $effect(() => {
    const key = draftKey;
    untrack(() => {
      clearTimeout(saveTimer);
      if (mounted && prevKey !== undefined && prevKey !== key) writeDraft(prevKey, value);
      if (key !== undefined && key !== prevKey) {
        const saved = readDraft(key);
        // First mount keeps what the app passed in; a key change swaps in that key's draft.
        if (mounted || value === '') value = saved;
      }
      prevKey = key;
      mounted = true;
    });
  });
  $effect(() => {
    const text = value;
    const key = untrack(() => draftKey);
    if (key === undefined) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => writeDraft(key, text), 400);
  });
  onDestroy(() => {
    clearTimeout(saveTimer);
    if (draftKey !== undefined) writeDraft(draftKey, value);
  });

  // ── Typing ──────────────────────────────────────────────────────────────────
  const typing = createTypingThrottle(() => ontyping?.(), untrack(() => typingEvery));

  // ── Grow ────────────────────────────────────────────────────────────────────
  // Where `field-sizing: content` exists the CSS does it; elsewhere the height is read from the content.
  const nativeGrow = typeof CSS !== 'undefined' && CSS.supports?.('field-sizing', 'content');
  function fit() {
    if (nativeGrow || !field) return;
    field.style.setProperty('--ca-composer-h', 'auto');
    // `max-block-size` caps it at `maxRows`.
    field.style.setProperty('--ca-composer-h', `${field.scrollHeight}px`);
  }
  $effect(() => {
    value;
    untrack(fit);
  });

  // ── Send ────────────────────────────────────────────────────────────────────
  const hasContent = $derived(value.trim().length > 0 || files.length > 0);
  function send() {
    if (disabled || streaming) return;
    const text = value.trim();
    if (!text && files.length === 0) return;
    const out = files.slice();
    onsend?.(text, out);
    value = '';
    files = [];
    clearTimeout(saveTimer);
    if (draftKey !== undefined) clearDraft(draftKey);
    typing.reset();
    closeList();
    field?.focus();
  }

  // ── Files ───────────────────────────────────────────────────────────────────
  function addFiles(list: readonly File[]) {
    if (disabled || list.length === 0) return;
    const { ok, rejected } = filterFiles(list, {
      accept,
      maxSize,
      room: maxFiles === undefined ? undefined : Math.max(0, maxFiles - files.length),
    });
    if (ok.length > 0) {
      files = [...files, ...ok];
      announce(t().composer.attachmentsAdded(ok.length));
    }
    if (rejected.length > 0) {
      const m = t().composer.rejected;
      announce(
        rejected
          .map((r) => (r.reason === 'type' ? m.type(r.file.name) : r.reason === 'size' ? m.size(r.file.name, formatBytes(maxSize ?? 0, { locale: locale() })) : m.count(r.file.name, maxFiles ?? 0)))
          .join('. '),
        'assertive'
      );
      onfilesrejected?.(rejected);
    }
  }
  const removeFile = (f: File) => {
    files = files.filter((x) => x !== f);
    field?.focus();
  };

  // Previews of image files are object URLs: made once per file, revoked when it leaves or the composer does.
  const urls = new Map<File, string>();
  let urlTick = $state(0);
  $effect(() => {
    const now = new Set(files);
    let changed = false;
    for (const [f, u] of urls)
      if (!now.has(f)) {
        URL.revokeObjectURL(u);
        urls.delete(f);
        changed = true;
      }
    for (const f of files)
      if (f.type.startsWith('image/') && !urls.has(f)) {
        urls.set(f, URL.createObjectURL(f));
        changed = true;
      }
    if (changed) untrack(() => urlTick++);
  });
  onDestroy(() => {
    for (const u of urls.values()) URL.revokeObjectURL(u);
    urls.clear();
  });
  const previewOf = (f: File) => (urlTick >= 0 ? urls.get(f) : undefined);

  function onpaste(e: ClipboardEvent) {
    const got = Array.from(e.clipboardData?.files ?? []);
    if (got.length === 0) return;
    e.preventDefault();
    addFiles(got);
  }
  let dragging = $state(false);
  const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files');
  function ondragover(e: DragEvent) {
    if (disabled || !hasFiles(e)) return;
    e.preventDefault();
    dragging = true;
  }
  function ondrop(e: DragEvent) {
    dragging = false;
    if (disabled || !hasFiles(e)) return;
    e.preventDefault();
    addFiles(Array.from(e.dataTransfer?.files ?? []));
  }

  // ── Suggestions ─────────────────────────────────────────────────────────────
  let found = $state<FoundTrigger | null>(null);
  let active = $state<ComposerTrigger | null>(null);
  let options = $state.raw<readonly ComposerSuggestion[]>([]);
  let hi = $state(0);
  /** The `start` of a trigger the person dismissed: it stays closed until they type another. */
  let dismissed = -1;
  let ask = 0;
  const listId = `${id}-list`;
  const optId = (i: number) => `${id}-opt-${i}`;
  const open = $derived(found !== null && options.length > 0);

  function closeList(remember = false) {
    if (remember && found) dismissed = found.start;
    ask++;
    found = null;
    active = null;
    options = [];
    hi = 0;
  }

  async function refresh() {
    if (!field || triggers.length === 0) return;
    const caret = field.selectionStart ?? 0;
    const hit = field.selectionEnd === caret ? findTrigger(value, caret, triggers.map((x) => x.char)) : null;
    const trig = hit ? triggers.find((x) => x.char === hit.char) : undefined;
    if (!hit || !trig || hit.query.length < (trig.minQuery ?? 0) || hit.start === dismissed) {
      if (!hit || hit.start !== dismissed) dismissed = -1;
      if (found) closeList();
      return;
    }
    const mine = ++ask;
    const got = await trig.items(hit.query);
    if (mine !== ask) return; // a newer keystroke asked again
    found = hit;
    active = trig;
    options = got;
    hi = 0;
    if (got.length > 0 && caretEl && field) {
      const r = caretRect(field, hit.start);
      caretEl.style.setProperty('--ca-caret-x', `${r.left}px`);
      caretEl.style.setProperty('--ca-caret-y', `${r.top}px`);
      caretEl.style.setProperty('--ca-caret-h', `${r.height}px`);
      announce(t().composer.suggestionsFound(got.length));
    } else if (got.length === 0 && hit.query.length > 0) {
      announce(t().composer.noSuggestions);
    }
  }

  async function choose(item: ComposerSuggestion) {
    if (!field || !found || !active) return;
    const trig = active;
    const text = trig.insert ? trig.insert(item) : `${trig.char}${item.label} `;
    const next = applyTrigger(value, field.selectionStart ?? value.length, found.start, text);
    closeList();
    value = next.text;
    await tick();
    field.focus();
    field.setSelectionRange(next.caret, next.caret);
    trig.onselect?.(item);
    typing.ping();
  }

  function onkeydown(e: KeyboardEvent) {
    if (open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        hi = (hi + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
        document.getElementById(optId(hi))?.scrollIntoView({ block: 'nearest' });
        return;
      }
      if ((e.key === 'Enter' || e.key === 'Tab') && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
        e.preventDefault();
        void choose(options[hi]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeList(true);
        return;
      }
    }
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Escape') {
      onescape?.();
      return;
    }
    if (e.key === 'ArrowUp' && value === '' && oneditlast) {
      e.preventDefault();
      oneditlast();
      return;
    }
    if (sendsOn(mode(), e)) {
      e.preventDefault();
      send();
    }
  }

  function oninput() {
    if (!field) return;
    value = field.value;
    if (value.trim()) typing.ping();
    else typing.reset();
    void refresh();
  }

  $effect(() => {
    if (!keyboardAware || !root) return;
    const action = keyboardAwareAction(root);
    return () => action.destroy();
  });

  const remaining = $derived(maxLength === undefined ? undefined : maxLength - value.length);
  const describedBy = $derived(
    [maxLength !== undefined ? `${id}-count` : '', disabled && disabledReason ? `${id}-why` : ''].filter(Boolean).join(' ') || undefined
  );
  const sendLabel = $derived(hasContent ? t().composer.send : t().composer.sendEmpty);
  const canStop = $derived(streaming && !!onstop);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div {...rest}
  bind:this={root}
  class="ca-composer {className}"
  data-dragging={dragging ? '' : undefined}
  role="group"
  aria-label={label ?? t().composer.message}
  ondragover={chain(rest.ondragover, ondragover)}
  ondragleave={chain(rest.ondragleave, () => (dragging = false))}
  ondrop={chain(rest.ondrop, ondrop)}
>
  {#if banner}
    <div class="ca-composer__grow"><div class="ca-composer__grow-in">{@render banner()}</div></div>
  {/if}
  {#if files.length > 0 || attachments}
    <div class="ca-composer__grow">
      <div class="ca-composer__grow-in">
        <div class="ca-composer__strip" role="group" aria-label={t().composer.attachments}>
          {#each files as f (f)}
            <ComposerAttachment name={f.name} size={f.size} preview={previewOf(f)} onremove={() => removeFile(f)} />
          {/each}
          {#if attachments}{@render attachments()}{/if}
        </div>
      </div>
    </div>
  {/if}

  <div class="ca-composer__row">
    {#if leading}{@render leading()}{/if}
    {#if attach}
      <button type="button" class="ca-composer__btn" aria-label={t().composer.attach} {disabled} onclick={() => picker?.click()}>
        <Paperclip size={20} aria-hidden="true" />
      </button>
      <input
        bind:this={picker}
        type="file"
        multiple={maxFiles === undefined || maxFiles > 1}
        {accept}
        hidden
        tabindex="-1"
        onchange={(e) => {
          addFiles(Array.from(e.currentTarget.files ?? []));
          e.currentTarget.value = '';
        }}
      />
    {/if}
    <div class="ca-composer__field">
      <textarea
        bind:this={field}
        {value}
        class="ca-composer__input"
        style="--ca-composer-rows:{maxRows}"
        rows="1"
        maxlength={maxLength}
        placeholder={placeholder ?? t().composer.placeholder}
        aria-label={label ?? t().composer.message}
        aria-keyshortcuts={shown === 'enter' ? 'Enter' : 'Control+Enter Meta+Enter'}
        aria-describedby={describedBy}
        aria-autocomplete={triggers.length > 0 ? 'list' : undefined}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? optId(hi) : undefined}
        readonly={disabled}
        aria-disabled={disabled ? 'true' : undefined}
        autocomplete="off"
        {oninput}
        {onkeydown}
        {onpaste}
        onfocus={syncMode}
        onclick={refresh}
        onkeyup={(e) => {
          // The caret moved without typing: the word it is in may be a trigger now, or no longer.
          if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key) || (!open && (e.key === 'ArrowUp' || e.key === 'ArrowDown'))) void refresh();
        }}
        onblur={() => closeList()}
      ></textarea>
      <span bind:this={caretEl} class="ca-composer__caret" aria-hidden="true"></span>
    </div>
    {#if trailing}{@render trailing()}{/if}
    {#if canStop}
      <button type="button" class="ca-composer__btn ca-composer__btn--send" aria-label={t().composer.stop} onclick={onstop}>
        <Square size={16} fill="currentColor" aria-hidden="true" />
      </button>
    {:else}
      <button
        type="button"
        class="ca-composer__btn ca-composer__btn--send"
        aria-label={sendLabel}
        aria-disabled={!hasContent || disabled ? 'true' : undefined}
        title={!hasContent && !disabled ? t().composer.sendEmpty : undefined}
        onclick={send}
      >
        <ArrowUp size={20} aria-hidden="true" />
      </button>
    {/if}
  </div>

  {#if disabled && disabledReason}
    <p id="{id}-why" class="ca-composer__note">{disabledReason}</p>
  {/if}
  {#if remaining !== undefined}
    <p id="{id}-count" class="ca-composer__count" class:ca-composer__count--low={remaining <= Math.max(10, (maxLength ?? 0) * 0.1)}>
      {value.length}/{maxLength}<span class="ca-sr-only"> {t().composer.charsLeft(remaining)}</span>
    </p>
  {/if}

  <FloatingLayer
    anchor={caretEl}
    {open}
    side="top"
    align="start"
    sideOffset={6}
    class="ca-composer__list glass-overlay"
    role="listbox"
    id={listId}
    aria-label={active?.label ?? t().composer.suggestions}
    exclude={() => (field ? [field] : [])}
    onDismiss={(reason) => {
      if (reason !== 'focus-outside') closeList(true);
    }}
  >
    {#each options as item, i (item.id)}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_interactive_supports_focus -->
      <div
        id={optId(i)}
        class="ca-composer__opt"
        role="option"
        aria-selected={i === hi}
        data-highlighted={i === hi ? '' : undefined}
        onmousedown={(e) => e.preventDefault()}
        onmouseenter={() => (hi = i)}
        onclick={() => void choose(item)}
      >
        {#if option}{@render option(item)}{:else}
          <span class="ca-composer__opt-label">{item.label}</span>
          {#if item.hint}<span class="ca-composer__opt-hint">{item.hint}</span>{/if}
        {/if}
      </div>
    {/each}
  </FloatingLayer>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-composer {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-2);
      min-inline-size: 0;
      padding: var(--ca-space-2) var(--ca-space-3);
      border-radius: var(--ca-radius-lg);
    }
    .ca-composer[data-dragging] { box-shadow: inset 0 0 0 var(--ca-border-width-strong) var(--ca-brand-main); background: var(--ca-action-selected); }

    /* The banner and the attachment strip open over 160 ms; the row below stays where it is. */
    .ca-composer__grow { display: grid; grid-template-rows: 1fr; }
    .ca-composer__grow-in { min-block-size: 0; overflow: hidden; }
    @media (prefers-reduced-motion: no-preference) {
      .ca-composer__grow { animation: ca-composer-open calc(var(--ca-duration-fast) * var(--ca-motion-scale, 1) * var(--ca-paint-scale, 1)) var(--ca-ease-standard); }
    }
    @keyframes ca-composer-open { from { grid-template-rows: 0fr; } to { grid-template-rows: 1fr; } }

    .ca-composer__strip { display: flex; flex-wrap: wrap; gap: var(--ca-space-2); padding-block-end: var(--ca-space-1); }

    /* One line: the buttons stay level with the bottom of the field as it grows. */
    .ca-composer__row { display: flex; align-items: flex-end; gap: var(--ca-space-2); min-inline-size: 0; }
    .ca-composer__field { position: relative; flex: 1; min-inline-size: 0; display: flex; }
    .ca-composer__input {
      --ca-composer-line: 1.4;
      --ca-composer-max-h: calc(var(--ca-composer-rows) * 1lh + (var(--ca-touch-target) - 1lh));
      box-sizing: border-box;
      flex: 1;
      min-inline-size: 0;
      min-block-size: var(--ca-touch-target);
      max-block-size: var(--ca-composer-max-h);
      margin: 0;
      padding-block: calc((var(--ca-touch-target) - 1lh) / 2);
      padding-inline: var(--ca-space-3);
      border: 0;
      border-radius: calc(var(--ca-touch-target) / 2);
      background: var(--ca-surface-raised);
      box-shadow: inset 0 0 0 1px var(--ca-outline-default);
      color: var(--ca-text-primary);
      font: inherit;
      font-size: var(--ca-font-size-body2);
      line-height: var(--ca-composer-line);
      resize: none;
      field-sizing: content;
      overflow-y: auto;
    }
    @supports not (field-sizing: content) {
      .ca-composer__input { block-size: var(--ca-composer-h, auto); }
    }
    .ca-composer__input::placeholder { color: var(--ca-text-secondary); }
    .ca-composer__input[readonly] { color: var(--ca-text-secondary); }

    .ca-composer__btn {
      appearance: none;
      flex: none;
      display: grid;
      place-items: center;
      inline-size: var(--ca-touch-target);
      block-size: var(--ca-touch-target);
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: var(--ca-radius-pill);
      background: none;
      color: var(--ca-text-secondary);
      font: inherit;
      cursor: pointer;
    }
    .ca-composer__btn:hover { background: var(--ca-action-hover); color: var(--ca-text-primary); }
    .ca-composer__btn:disabled { cursor: not-allowed; }
    .ca-composer__btn--send { background: var(--ca-brand-fill); color: var(--ca-brand-contrast); }
    .ca-composer__btn--send:hover { background: var(--ca-brand-fill); color: var(--ca-brand-contrast); filter: brightness(1.08); }
    .ca-composer__btn--send[aria-disabled='true'] {
      background: var(--ca-action-hover);
      color: var(--ca-text-secondary);
      cursor: not-allowed;
      filter: none;
    }

    .ca-composer__note { margin: 0; color: var(--ca-text-secondary); font-size: var(--ca-font-size-caption); }
    .ca-composer__count {
      margin: 0;
      color: var(--ca-text-secondary);
      font-size: var(--ca-font-size-caption);
      font-variant-numeric: tabular-nums;
      text-align: end;
    }
    .ca-composer__count--low { color: var(--ca-semantic-error); }

    /* A zero-size marker at the typed trigger character: the list is positioned against it. */
    .ca-composer__caret {
      position: absolute;
      inset-inline-start: var(--ca-caret-x, 0);
      inset-block-start: var(--ca-caret-y, 0);
      inline-size: 0;
      block-size: var(--ca-caret-h, 1lh);
      pointer-events: none;
    }

    :global(.ca-composer__list) {
      min-inline-size: 12rem;
      max-inline-size: min(22rem, 90vw);
      max-block-size: 14rem;
      overflow-y: auto;
      padding: var(--ca-space-1);
      border-radius: var(--ca-radius-lg);
    }
    :global(.ca-composer__opt) {
      display: flex;
      align-items: baseline;
      gap: var(--ca-space-2);
      min-block-size: 2.25rem;
      padding: var(--ca-space-1) var(--ca-space-2);
      border-radius: var(--ca-radius-md);
      color: var(--ca-text-primary);
      font-size: var(--ca-font-size-body2);
      cursor: pointer;
    }
    :global(.ca-composer__opt[data-highlighted]) { background: var(--ca-action-hover); }
    :global(.ca-composer__opt-label) { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    :global(.ca-composer__opt-hint) { color: var(--ca-text-secondary); font-size: var(--ca-font-size-caption); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

    @media (forced-colors: active) {
      .ca-composer__input { border: 1px solid CanvasText; }
      :global(.ca-composer__opt[data-highlighted]) { outline: var(--ca-border-width-strong) solid Highlight; }
    }
}
</style>
