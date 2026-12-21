<script lang="ts">
  /**
   * RichTextEditor: a message template editor with variables as tokens.
   *
   *   <RichTextEditor bind:value label="Message" {variables} {engine} />
   *
   * Type `{{` (or use the Insert variable menu) to pick from the list of variables the app allows: a variable
   * becomes one token that moves, selects and deletes as a whole. Only a listed variable can be inserted. Bold,
   * italic and code come with Ctrl or Cmd + B, I and E, or the toolbar. `value` is a small inline Markdown with
   * `{{key}}` for each variable (see `serializeRich` and `renderRich`), so a template saves as plain text.
   *
   * The engine (Lexical) is an optional peer, loaded when the editor mounts: pass `engine` with your own
   * imports so your bundler includes it.
   */
  import type { HTMLAttributes } from 'svelte/elements';
  import { Bold, Braces, Code, Italic } from '@lucide/svelte';
  import type { LexicalCommand } from 'lexical';
  import Toggle from '../components/Toggle/Toggle.svelte';
  import DropdownMenu from '../components/DropdownMenu/DropdownMenu.svelte';
  import DropdownMenuItem from '../components/DropdownMenu/DropdownMenuItem.svelte';
  import Toolbar from '../components/Toolbar/Toolbar.svelte';
  import { editor as editorMessages } from '../i18n/groups/editor.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import { announce } from '../utils/announce.js';
  import { type Engine, type EngineLoader, loadEngine } from './engine.js';
  import { matchVariables, parseRich, type RichDoc, serializeRich, type Variable } from './rich.js';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'placeholder' | 'onchange' | 'class'> {
    /** Bindable. The saved text: inline Markdown with `{{key}}` for each variable. */
    value?: string;
    /** The variables the app allows. A key that is not here cannot be inserted. */
    variables?: readonly Variable[];
    /** Accessible name; also the visible label unless `hideLabel`. */
    label: string;
    hideLabel?: boolean;
    description?: string;
    error?: string;
    placeholder?: string;
    disabled?: boolean;
    readonly?: boolean;
    /** Loads the engine: `() => Promise.all([import("lexical"), import("@lexical/rich-text"), import("@lexical/history")])`. */
    engine: EngineLoader;
    /** Every change of the saved text. */
    onchange?: (value: string) => void;
    /** Rows of height the box starts with. Default 4. */
    rows?: number;
    class?: string;
  }

  let {
    value = $bindable(''),
    variables = [],
    label,
    hideLabel = false,
    description,
    error,
    placeholder = '',
    disabled = false,
    readonly = false,
    engine,
    onchange,
    rows = 4,
    class: className = '',
    ...rest
  }: Props = $props();

  const t = useMessages(editorMessages);
  const uid = $props.id();
  const labelOf = (key: string) => variables.find((v) => v.key === key)?.label ?? key;

  let host = $state<HTMLDivElement>();
  let box = $state<HTMLDivElement>();
  let status = $state<'loading' | 'ready' | 'missing'>('loading');
  let eng: Engine | undefined;
  let ed: ReturnType<Engine['lexical']['createEditor']> | undefined;
  /** The last text the editor produced or took, so a value set from outside is told apart from our own. */
  let last = '';

  let marks = $state({ bold: false, italic: false, code: false });
  let empty = $state(true);

  // ── The `{{` list ─────────────────────────────────────────────────────────────
  let open = $state(false);
  let query = $state('');
  let active = $state(0);
  let at = $state({ x: 0, y: 0 });
  const items = $derived(matchVariables(variables, query));
  const optionId = (i: number) => `${uid}-opt-${i}`;
  $effect(() => {
    if (!open) return;
    // Spoken when the list opens and each time the matches change.
    announce(items.length ? t().editor.richText.results(items.length) : t().editor.richText.noVariables);
  });
  $effect(() => {
    if (active >= items.length) active = Math.max(0, items.length - 1);
  });

  // ── Editor state ⇄ model ─────────────────────────────────────────────────────
  function toDoc(e: Engine): RichDoc {
    const L = e.lexical;
    const lines: RichDoc = [];
    for (const block of L.$getRoot().getChildren()) {
      let line: RichDoc[number] = [];
      const kids = L.$isElementNode(block) ? block.getChildren() : [block];
      for (const n of kids) {
        if (L.$isLineBreakNode(n)) {
          lines.push(line);
          line = [];
          continue;
        }
        if (!L.$isTextNode(n)) continue;
        const m = { ...(n.hasFormat('bold') && { bold: true }), ...(n.hasFormat('italic') && { italic: true }), ...(n.hasFormat('code') && { code: true }) };
        const key = e.variableKey(n);
        line.push(key ? { t: 'var', key, ...m } : { t: 'text', v: n.getTextContent(), ...m });
      }
      lines.push(line);
    }
    return lines;
  }

  function fill(e: Engine, source: string) {
    const L = e.lexical;
    const root = L.$getRoot();
    root.clear();
    for (const line of parseRich(source, variables)) {
      const p = L.$createParagraphNode();
      for (const s of line) {
        const node = s.t === 'var' ? new e.Variable(labelOf(s.key), s.key) : L.$createTextNode(s.v);
        if (s.bold) node.toggleFormat('bold');
        if (s.italic) node.toggleFormat('italic');
        if (s.code) node.toggleFormat('code');
        p.append(node);
      }
      root.append(p);
    }
  }

  function caretPoint() {
    const sel = host?.ownerDocument.getSelection();
    const wrap = box?.getBoundingClientRect();
    if (!sel?.rangeCount || !wrap) return { x: 0, y: 0 };
    const r = sel.getRangeAt(0).getBoundingClientRect();
    // A collapsed caret on an empty line reports an empty rect: fall back to the line box of the field.
    const rect = r.width === 0 && r.height === 0 && r.top === 0 ? (host as HTMLElement).getBoundingClientRect() : r;
    return { x: Math.max(0, rect.left - wrap.left), y: rect.bottom - wrap.top };
  }

  /** Inserts the token for `v`, replacing the `{{query` just typed (or at the caret). */
  function insert(v: Variable, replaceTrigger: boolean) {
    const e = eng;
    if (!e || !ed) return;
    const L = e.lexical;
    ed.update(() => {
      let sel = L.$getSelection();
      if (!L.$isRangeSelection(sel)) {
        L.$getRoot().selectEnd();
        sel = L.$getSelection();
      }
      if (!L.$isRangeSelection(sel)) return;
      const token = new e.Variable(v.label, v.key);
      const node = sel.anchor.getNode();
      const trigger = replaceTrigger && L.$isTextNode(node) ? /\{\{([^\s{}]*)$/.exec(node.getTextContent().slice(0, sel.anchor.offset)) : null;
      if (trigger && L.$isTextNode(node)) {
        const end = sel.anchor.offset;
        const start = end - trigger[0].length;
        const cuts = [start, end].filter((o) => o > 0 && o < node.getTextContentSize());
        const parts = cuts.length ? node.splitText(...cuts) : [node];
        parts[start > 0 ? 1 : 0].replace(token);
        token.selectNext();
      } else {
        sel.insertNodes([token]);
        token.selectNext();
      }
    });
    open = false;
    announce(t().editor.richText.inserted(v.label));
    ed.focus();
  }

  function format(kind: 'bold' | 'italic' | 'code') {
    if (!ed || !eng) return;
    ed.dispatchCommand(eng.lexical.FORMAT_TEXT_COMMAND, kind);
    ed.focus();
  }

  $effect(() => {
    if (!host) return;
    const el = host;
    let dead = false;
    let off: (() => void)[] = [];
    loadEngine(engine).then(
      (e) => {
        if (dead) return;
        eng = e;
        try {
        const L = e.lexical;
        const editor = L.createEditor({
          namespace: 'ca-rich-text',
          nodes: [e.Variable as never],
          onError: (err) => {
            throw err;
          },
          editable: !disabled && !readonly,
        });
        ed = editor;
        editor.setRootElement(el);
        off.push(e.richText.registerRichText(editor), e.history.registerHistory(editor, e.history.createEmptyHistoryState(), 300));
        editor.update(() => fill(e, value), { discrete: true, tag: 'history-merge' });
        last = value;
        empty = !value;
        const key = <P extends KeyboardEvent | null>(cmd: LexicalCommand<P>, run: () => void) =>
          editor.registerCommand(
            cmd,
            (ev: P) => {
              if (!open) return false;
              ev?.preventDefault();
              run();
              return true;
            },
            L.COMMAND_PRIORITY_HIGH,
          );
        off.push(
          key(L.KEY_ARROW_DOWN_COMMAND, () => (active = items.length ? (active + 1) % items.length : 0)),
          key(L.KEY_ARROW_UP_COMMAND, () => (active = items.length ? (active - 1 + items.length) % items.length : 0)),
          key(L.KEY_ENTER_COMMAND, () => items[active] && insert(items[active], true)),
          key(L.KEY_TAB_COMMAND, () => items[active] && insert(items[active], true)),
          key(L.KEY_ESCAPE_COMMAND, () => (open = false)),
          editor.registerUpdateListener(({ editorState, dirtyElements, dirtyLeaves }) => {
            editorState.read(() => {
              const sel = L.$getSelection();
              if (L.$isRangeSelection(sel)) {
                marks = { bold: sel.hasFormat('bold'), italic: sel.hasFormat('italic'), code: sel.hasFormat('code') };
                const node = sel.anchor.getNode();
                const m =
                  sel.isCollapsed() && L.$isTextNode(node) && !e.variableKey(node)
                    ? /\{\{([^\s{}]*)$/.exec(node.getTextContent().slice(0, sel.anchor.offset))
                    : null;
                if (m && variables.length) {
                  if (!open || query !== m[1]) active = 0;
                  query = m[1];
                  if (!open) at = caretPoint();
                  open = true;
                } else open = false;
              } else open = false;
              if (dirtyElements.size === 0 && dirtyLeaves.size === 0) return;
              const next = serializeRich(toDoc(e));
              empty = next === '';
              if (next === last) return;
              last = next;
              value = next;
              onchange?.(next);
            });
          }),
        );
        status = 'ready';
        } catch (err) {
          // The engine loaded but would not start (a version this editor does not support): same message, with the cause logged.
          console.error(err);
          status = 'missing';
        }
      },
      (err) => {
        if (dead) return;
        console.error(err);
        status = 'missing';
      },
    );
    return () => {
      dead = true;
      for (const f of off) f();
      off = [];
      ed?.setRootElement(null);
      ed = undefined;
      eng = undefined;
    };
  });

  // A value set from outside (data that loaded, a reset) replaces the content; our own emissions are skipped.
  $effect(() => {
    const v = value;
    const e = eng;
    if (!ed || !e || v === last) return;
    last = v;
    empty = !v;
    ed.update(() => fill(e, v), { tag: 'history-merge' });
  });
  $effect(() => {
    ed?.setEditable(!disabled && !readonly);
  });
</script>

<div {...rest} class="ca-rte {className}" data-status={status} data-disabled={disabled ? '' : undefined}>
  <p id="{uid}-label" class={['ca-rte__label', { 'ca-sr-only': hideLabel }]}>{label}</p>
  {#if status === 'missing'}
    <p class="ca-rte__missing" role="alert">{t().editor.richText.missing('lexical, @lexical/rich-text, @lexical/history')}</p>
  {:else}
    <div class="ca-rte__box" bind:this={box} data-invalid={error ? '' : undefined}>
      <Toolbar aria-label={t().editor.richText.toolbar} class="ca-rte__toolbar">
        <Toggle size="sm" variant="ghost" icon={Bold} aria-label={t().editor.richText.bold} pressed={marks.bold} disabled={disabled || readonly || status !== 'ready'} onchange={() => format('bold')} />
        <Toggle size="sm" variant="ghost" icon={Italic} aria-label={t().editor.richText.italic} pressed={marks.italic} disabled={disabled || readonly || status !== 'ready'} onchange={() => format('italic')} />
        <Toggle size="sm" variant="ghost" icon={Code} aria-label={t().editor.richText.code} pressed={marks.code} disabled={disabled || readonly || status !== 'ready'} onchange={() => format('code')} />
        {#if variables.length}
          <DropdownMenu side="bottom" align="start">
            {#snippet triggerChild(props)}
              <button type="button" class="ca-rte__insert" disabled={disabled || readonly || status !== 'ready'} {...props}><Braces size={16} aria-hidden="true" />{t().editor.richText.variable}</button>
            {/snippet}
            {#each variables as v (v.key)}
              <DropdownMenuItem onclick={() => insert(v, false)}>{v.label}</DropdownMenuItem>
            {/each}
          </DropdownMenu>
        {/if}
      </Toolbar>
      <div class="ca-rte__field" style:--ca-rte-rows={rows}>
        {#if empty && placeholder && status === 'ready' && !disabled}<span class="ca-rte__placeholder" aria-hidden="true">{placeholder}</span>{/if}
        <div
          bind:this={host}
          class="ca-rte__input"
          role="textbox"
          contenteditable={status === 'ready' && !disabled && !readonly ? 'true' : 'false'}
          tabindex={status === 'ready' ? 0 : -1}
          aria-multiline="true"
          aria-labelledby="{uid}-label"
          aria-describedby={[description ? `${uid}-desc` : '', error ? `${uid}-err` : ''].filter(Boolean).join(' ') || undefined}
          aria-invalid={error ? 'true' : undefined}
          aria-disabled={disabled ? 'true' : undefined}
          aria-readonly={readonly ? 'true' : undefined}
          aria-controls={open ? `${uid}-list` : undefined}
          aria-activedescendant={open && items.length ? optionId(active) : undefined}
          aria-busy={status === 'loading' ? 'true' : undefined}
        ></div>
        {#if status === 'loading'}<span class="ca-rte__loading">{t().editor.richText.loading}</span>{/if}
      </div>
      {#if open}
        <ul id="{uid}-list" class="ca-rte__list" role="listbox" aria-label={t().editor.richText.variablesList} style:--ca-rte-x="{at.x}px" style:--ca-rte-y="{at.y}px">
          {#each items as v, i (v.key)}
            <!-- The list is driven from the editor's keys (the editor keeps the focus), so an option takes the pointer only. -->
            <li id={optionId(i)} role="option" aria-selected={i === active} data-active={i === active ? '' : undefined} data-highlighted={i === active ? '' : undefined} onmousedown={(e) => { e.preventDefault(); insert(v, true); }}>
              <span class="ca-rte__opt-label">{v.label}</span>
              <code class="ca-rte__opt-key">{`{{${v.key}}}`}</code>
            </li>
          {:else}
            <li class="ca-rte__none" role="presentation">{t().editor.richText.noVariables}</li>
          {/each}
        </ul>
      {/if}
    </div>
    {#if error}<p id="{uid}-err" class="ca-rte__hint ca-rte__hint--error" role="alert">{error}</p>
    {:else if description}<p id="{uid}-desc" class="ca-rte__hint">{description}</p>{/if}
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  .ca-rte { display: flex; flex-direction: column; gap: var(--ca-field-gap, var(--ca-space-1)); width: 100%; min-width: 0; }
  .ca-rte__label { margin: 0; font-size: var(--ca-font-size-label); font-weight: var(--ca-font-weight-medium); color: var(--ca-text-primary); }
  .ca-rte__box {
    position: relative;
    display: flex;
    flex-direction: column;
    border: var(--ca-border-width) solid var(--ca-field-border-color);
    border-radius: min(var(--ca-radius-control), var(--ca-radius-lg));
    background: var(--ca-field-bg);
    box-shadow: var(--ca-field-shadow);
  }
  .ca-rte__box[data-invalid] { border-color: var(--ca-semantic-error); }
  .ca-rte[data-disabled] .ca-rte__box { opacity: 0.6; }
  .ca-rte :global(.ca-rte__toolbar) { padding: var(--ca-space-1); border-bottom: var(--ca-border-width) solid var(--ca-outline-subtle); }
  .ca-rte__insert {
    box-sizing: border-box;
    display: inline-flex;
    border: 0;
    background: transparent;
    align-items: center;
    gap: var(--ca-space-1);
    min-height: var(--ca-space-8);
    padding-inline: var(--ca-space-2);
    border-radius: var(--ca-radius-sm);
    font-size: var(--ca-font-size-body2);
    color: var(--ca-text-primary);
  }
  .ca-rte__insert:hover { background: var(--ca-action-hover); }
  .ca-rte__insert:disabled { color: var(--ca-text-disabled); }
  .ca-rte__field { position: relative; }
  .ca-rte__input {
    box-sizing: border-box;
    min-height: calc(var(--ca-rte-rows, 4) * 1.6em + var(--ca-space-4));
    padding: var(--ca-space-2) var(--ca-space-3);
    /* The page's one focus ring, drawn inside the box so the box's border stays whole. */
    --ca-focus-offset: calc(var(--ca-border-width-focus) * -1);
    color: var(--ca-text-primary);
    font-size: max(var(--ca-input-font-floor), var(--ca-font-size-body1));
    line-height: 1.6;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .ca-rte__input :global(p) { margin: 0; }
  .ca-rte__input :global(code), .ca-rte__input :global([class*='code']) { font-family: var(--ca-font-mono); }
  .ca-rte__placeholder, .ca-rte__loading { position: absolute; inset: var(--ca-space-2) var(--ca-space-3) auto; color: var(--ca-text-secondary); pointer-events: none; }
  /* A variable is one token: a pill, with the braces drawn so it is not told apart by colour alone. */
  .ca-rte__input :global(.ca-rte__variable) {
    padding: 0 var(--ca-space-1-5, 6px);
    border: var(--ca-border-width) solid color-mix(in oklab, var(--ca-brand-main) 40%, transparent);
    border-radius: var(--ca-radius-pill);
    background: color-mix(in oklab, var(--ca-brand-main) 10%, transparent);
    color: var(--ca-brand-text);
    font-size: 0.92em;
  }
  .ca-rte__input :global(.ca-rte__variable)::before { content: '{{'; opacity: 0.6; }
  .ca-rte__input :global(.ca-rte__variable)::after { content: '}}'; opacity: 0.6; }
  .ca-rte__list {
    position: absolute;
    z-index: var(--ca-z-dropdown);
    inset-inline-start: var(--ca-rte-x);
    top: var(--ca-rte-y);
    min-width: 14rem;
    max-width: 100%;
    max-height: 14rem;
    margin: var(--ca-space-1) 0 0;
    padding: var(--ca-space-1);
    overflow-y: auto;
    list-style: none;
    border: var(--ca-border-width) solid var(--ca-outline-subtle);
    border-radius: var(--ca-radius-md);
    background: var(--ca-surface-overlay);
    box-shadow: var(--ca-shadow-md, 0 8px 24px rgb(0 0 0 / 0.16));
  }
  .ca-rte__list li { display: flex; justify-content: space-between; gap: var(--ca-space-3); align-items: baseline; padding: var(--ca-space-2); border-radius: var(--ca-radius-sm); font-size: var(--ca-font-size-body2); color: var(--ca-text-primary); }
  .ca-rte__list li[data-active] { background: var(--ca-action-hover); outline: var(--ca-border-width-strong) solid var(--ca-focus-ring); outline-offset: calc(-1 * var(--ca-border-width-strong)); }
  .ca-rte__opt-key { color: var(--ca-text-secondary); font-family: var(--ca-font-mono); font-size: var(--ca-font-size-caption); }
  .ca-rte__none { color: var(--ca-text-secondary); }
  .ca-rte__hint, .ca-rte__missing { margin: 0; font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
  .ca-rte__hint--error, .ca-rte__missing { color: var(--ca-semantic-error); }
  @media (forced-colors: active) {
    .ca-rte__input :global(.ca-rte__variable) { border-color: CanvasText; }
    .ca-rte__list li[data-active] { outline-color: Highlight; }
  }
}
</style>
