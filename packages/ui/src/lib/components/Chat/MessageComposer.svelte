<script lang="ts">
  import { chain } from '../../utils/chain.js';
  import type { HTMLAttributes } from 'svelte/elements';
  import { untrack } from 'svelte';
  import type { Snippet } from 'svelte';
  import { ArrowUp, Paperclip, Square } from '@lucide/svelte';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import { composer as composerMessages } from '../../i18n/groups/composer.js';
  import { announce } from '../../utils/announce.js';
  import { uid } from '../../utils/index.js';
  import { steadyHeight } from './steady-height.js';
  import { keyboardAware as padForKeyboard } from '../../actions/keyboard-aware.js';
  import { viewport } from '../../stores/viewport.svelte.js';
  import SuggestionList from '../Suggest/SuggestionList.svelte';
  import ComposerAttachment from './ComposerAttachment.svelte';
  import { formatBytes } from '../../utils/format.js';
  import Spinner from '../Spinner/Spinner.svelte';
  import { useComposerDrop } from './composer-drop.svelte.js';
  import { useComposerSend } from './composer-send.svelte.js';
  import { filePreviews } from '../../utils/file-previews.svelte.js';
  import { FieldSuggestions } from '../Suggest/suggestions.js';
  import { fixedBar } from '../../stores/bar-insets.svelte.js';
  import { admitFiles } from '../FileUpload/files.js';
  import {
    createTypingThrottle,
    softKeyboard,
    sendsOn,
    type ComposerSuggestion,
    type ComposerTrigger,
    type FileRejection,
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
   * Send becomes Stop (`onstop`); `allowSendWhileStreaming` keeps both. It stays above the on-screen keyboard.
   *
   * `onsend` may return a promise or `false`: text, files and draft stay until the send is accepted, and no
   * second send starts meanwhile. `footer` puts the tools and your own send button on a row under the field.
   *
   * Usage:
   *   <MessageComposer bind:value {onsend} draftKey={channel.id} maxLength={4000} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'placeholder' | 'class' | 'role' | 'aria-label'> {
    /** Bindable. The text. Cleared after a send. */
    value?: string;
    /** Bindable. The files waiting to be sent (pasted, dropped, attached). Cleared after a send. */
    files?: File[];
    /** Characters allowed. Stops typing at the limit; `showCount` says when the `n/max` counter shows. */
    maxLength?: number;
    /** The `n/max` counter of `maxLength`: `'near'` once 10% (at least 10 characters) are left, `true` always. @default 'near' */
    showCount?: boolean | 'near';
    /** `'note'`: an internal note, not a reply. The composer is tinted (`--ca-composer-note-bg`) and send reads "Save note". */
    tone?: 'reply' | 'note';
    /** The accessible name of the send button while there is something to send. Default: "Send", or "Save note". */
    sendLabel?: string;
    /** Rows the field grows to before it scrolls. */
    maxRows?: number;
    /** `enter`, `mod-enter` or `auto` (see above). */
    sendOn?: 'enter' | 'mod-enter' | 'auto';
    /**
     * Send pressed or the shortcut used. Receives the trimmed text and the files. Not called for an empty
     * message. Return `false`, or a promise that rejects or resolves `false`, to keep everything; a promise
     * keeps it until it resolves. Any other return clears at once.
     */
    onsend?: (text: string, files: File[]) => unknown;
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
    onstop?: () => void; // Stop was pressed. Needs `streaming`.
    /** Keep `onsend` live while `streaming` (queue there): a filled field shows Send beside Stop. */
    allowSendWhileStreaming?: boolean;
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
    /** A row under a full-width field, with `leading`, the attach button and `trailing`; replaces the send button. */
    footer?: Snippet<[{ canSend: boolean; pending: boolean; send: () => void }]>;
    /** The suggestion row. Default: the label, and the hint after it. */
    option?: Snippet<[ComposerSuggestion]>;
    class?: string;
  }
  let {
    value = $bindable(''),
    files = $bindable([]),
    maxLength,
    showCount = 'near',
    tone = 'reply',
    sendLabel: sendName,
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
    allowSendWhileStreaming = false,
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
    footer,
    option,
    class: className = '',
    ...rest
  }: Props = $props();

  const id = uid('composer');
  let root = $state<HTMLElement | null>(null);
  let field = $state<HTMLTextAreaElement | null>(null);
  let picker = $state<HTMLInputElement | null>(null);

  // ── Send mode ───────────────────────────────────────────────────────────────
  const mode = (): 'enter' | 'mod-enter' => (sendOn === 'auto' ? (softKeyboard(viewport.keyboardOpen) ? 'mod-enter' : 'enter') : sendOn);
  /** What `aria-keyshortcuts` says; refreshed when the field takes focus, where the keyboard may just have opened. */
  let shown = $state<'enter' | 'mod-enter'>(untrack(() => (sendOn === 'auto' ? 'enter' : sendOn)));
  const syncMode = () => (shown = mode());
  $effect(() => {
    sendOn;
    viewport.keyboardOpen;
    untrack(syncMode);
  });

  // ── Draft and send ──────────────────────────────────────────────────────────
  const sending = useComposerSend({
    key: () => draftKey,
    value: () => value,
    setValue: (v) => (value = v),
    files: () => files,
    setFiles: (v) => (files = v),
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
  const canSend = $derived(hasContent && !disabled && (!streaming || allowSendWhileStreaming) && !sending.pending);
  function send() {
    if (!canSend) return;
    sending.submit(
      () => onsend?.(value.trim(), files.slice()),
      () => {
        typing.reset();
        list.close();
        field?.focus();
      },
      () => announce(t().composer.sendFailed, 'assertive'),
    );
  }

  // ── Files ───────────────────────────────────────────────────────────────────
  function addFiles(list: readonly File[]) {
    if (disabled || list.length === 0) return;
    const limits = maxFiles === undefined ? undefined : { count: maxFiles };
    const { accepted: ok, rejected } = admitFiles(list, { accept, maxSize, limits, taken: files.length });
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
  const removeFile = (at: number) => {
    files = files.filter((_, i) => i !== at);
    field?.focus();
  };

  const previewOf = filePreviews(() => files);

  const drop = useComposerDrop(() => disabled, addFiles);

  // ── Suggestions: FieldSuggestions, shared with MentionField ──
  const list = new FieldSuggestions(id, {
    field: () => field,
    value: () => value,
    triggers: () => triggers,
    write: (text) => {
      value = text;
      typing.ping();
    },
  });

  function onkeydown(e: KeyboardEvent) {
    if (list.keydown(e)) return;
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
    void list.refresh();
  }

  const remaining = $derived(maxLength === undefined ? undefined : maxLength - value.length);
  const low = $derived(remaining !== undefined && remaining <= Math.max(10, (maxLength ?? 0) * 0.1));
  // Hidden, the counter also leaves the field's description: a screen reader hears it only near the limit (#1832).
  const counted = $derived(remaining !== undefined && (showCount === true || (showCount === 'near' && low)));
  const describedBy = $derived(
    [counted ? `${id}-count` : '', disabled && disabledReason ? `${id}-why` : ''].filter(Boolean).join(' ') || undefined
  );
  const sendLabel = $derived(hasContent ? (sendName ?? (tone === 'note' ? t().composer.saveNote : t().composer.send)) : t().composer.sendEmpty);
  const canStop = $derived(streaming && !!onstop);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div {...rest}
  bind:this={root}
  {@attach keyboardAware && padForKeyboard()}
  {@attach fixedBar('bottom', { reserve: false })}
  class="ca-composer {className}"
  data-tone={tone === 'note' ? 'note' : undefined}
  data-dragging={drop.dragging ? '' : undefined}
  role="group"
  aria-label={label ?? t().composer.message}
  ondragover={chain(rest.ondragover, drop.ondragover)}
  ondragleave={chain(rest.ondragleave, drop.ondragleave)}
  ondrop={chain(rest.ondrop, drop.ondrop)}
>
  {#if banner}
    <div class="ca-composer__grow"><div class="ca-composer__grow-in">{@render banner()}</div></div>
  {/if}
  {#if files.length > 0 || attachments}
    <div class="ca-composer__grow">
      <div class="ca-composer__grow-in">
        <div class="ca-composer__strip" role="group" aria-label={t().composer.attachments}>
          {#each files as f, i (i)}
            <ComposerAttachment name={f.name} size={f.size} preview={previewOf(f)} onremove={() => removeFile(i)} />
          {/each}
          {#if attachments}{@render attachments()}{/if}
        </div>
      </div>
    </div>
  {/if}

  {#snippet tools()}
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
  {/snippet}
  {#snippet end()}
    {#if trailing}{@render trailing()}{/if}
    {#if canStop}
      <button type="button" class="ca-composer__btn ca-composer__btn--send" aria-label={t().composer.stop} onclick={onstop}>
        <Square size={16} fill="currentColor" aria-hidden="true" />
      </button>
    {/if}{#if footer}
      {#if !canStop || canSend}{@render footer({ canSend, send, pending: sending.pending })}{/if}
    {:else if !canStop || (allowSendWhileStreaming && hasContent)}
      <button
        type="button"
        class="ca-composer__btn ca-composer__btn--send"
        aria-label={sendLabel}
        aria-disabled={!hasContent || disabled || sending.pending ? 'true' : undefined}
        aria-busy={sending.pending || undefined}
        title={!hasContent && !disabled ? t().composer.sendEmpty : undefined}
        onclick={send}
      >
        {#if sending.pending}<Spinner size={20} role="presentation" aria-hidden="true" />{:else}<ArrowUp size={20} aria-hidden="true" />{/if}
      </button>
    {/if}
  {/snippet}

  <div class="ca-composer__row">
    {#if !footer}{@render tools()}{/if}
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
        aria-controls={list.open ? list.listId : undefined}
        aria-activedescendant={list.open ? list.optionId(list.hi) : undefined}
        readonly={disabled}
        aria-disabled={disabled ? 'true' : undefined}
        autocomplete="off"
        {@attach steadyHeight}
        {oninput}
        {onkeydown}
        onpaste={drop.onpaste}
        onfocus={() => (list.focused(), syncMode())}
        onclick={list.refresh}
        onkeyup={list.keyup}
        onblur={list.blurred}
      ></textarea>
      <SuggestionList {list} block="ca-composer" field={() => field} {option} />
    </div>
    {#if !footer}{@render end()}{/if}
  </div>
  {#if footer}
    <div class="ca-composer__footer">
      {@render tools()}
      <div class="ca-composer__end">{@render end()}</div>
    </div>
  {/if}

  {#if disabled && disabledReason}
    <p id="{id}-why" class="ca-composer__note">{disabledReason}</p>
  {/if}
  {#if counted}
    <p id="{id}-count" class={['ca-composer__count', { 'ca-composer__count--low': low }]}>
      {value.length}/{maxLength}<span class="ca-sr-only"> {t().composer.charsLeft(remaining ?? 0)}</span>
    </p>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-composer {
      /* Positioned, so the bar registry counts it while it rests on the bottom edge (#2613). */
      position: relative;
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-2);
      min-inline-size: 0;
      padding: var(--ca-space-2) var(--ca-space-3);
      border-radius: var(--ca-radius-lg);
    }
    .ca-composer[data-dragging] { box-shadow: inset 0 0 0 var(--ca-border-width-strong) var(--ca-brand-main); background: var(--ca-action-selected); }
    /* An internal note reads apart from a reply at a glance (#1832): the warning tint over the surface around it. */
    .ca-composer[data-tone='note'] {
      --ca-composer-note-bg: var(--ca-semantic-warning-muted, color-mix(in oklab, var(--ca-semantic-warning) 10%, transparent));
      background: var(--ca-composer-note-bg);
      box-shadow: inset 0 0 0 var(--ca-border-width) var(--ca-semantic-warning);
    }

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
    .ca-composer__footer, .ca-composer__end { display: flex; align-items: center; gap: var(--ca-space-2); }
    .ca-composer__footer { flex-wrap: wrap; }
    .ca-composer__end { margin-inline-start: auto; }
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
      padding-inline: var(--ca-space-4);
      border: 0;
      border-radius: calc(var(--ca-touch-target) / 2);
      background: var(--ca-surface-raised);
      box-shadow: inset 0 0 0 1px var(--ca-outline-default);
      color: var(--ca-text-primary);
      font: inherit;
      font-size: var(--ca-input-font-size);
      line-height: var(--ca-composer-line);
      resize: none;
      field-sizing: content;
      overflow-y: auto;
    }
    @supports not (field-sizing: content) {
      .ca-composer__input { block-size: var(--ca-composer-h, auto); }
    }
    .ca-composer__input::placeholder { color: var(--ca-text-secondary); display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    /* A placeholder is never cut in half (#2613): one line with an ellipsis; only the value grows the field. */
    .ca-composer__input:placeholder-shown { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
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

    @media (forced-colors: active) {
      .ca-composer__input { border: 1px solid CanvasText; }
      .ca-composer[data-tone='note'] { border: 1px dashed CanvasText; }
    }
}
</style>
