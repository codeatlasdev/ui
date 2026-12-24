<script lang="ts">
  /**
   * BlockEditor: edits a document of blocks (`{ id, type, ...fields }`) described by a set from `defineBlocks`.
   *
   *   <BlockEditor bind:blocks label="Post" {draft} {version} onpublish={save} preview />
   *
   * Add a block from the menu; drag a block by its grip, press Space on the grip, or press Alt+Up / Alt+Down
   * inside it to move it (the new position is announced); duplicate and remove from the row's menu. Each
   * field has the editor of its kind. A problem in the document (an image without alt text, a text over its
   * limit) is listed, and publishing waits until none is left. With a `draft`, every edit is kept on this
   * device and a reload offers to restore it. `onpublish` may throw a `BlockConflictError`: the editor then
   * says so and keeps what you wrote.
   */
  import type { HTMLAttributes } from 'svelte/elements';
  import { onMount, tick, type Snippet } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import { Plus } from '@lucide/svelte';
  import Alert from '../components/Alert/Alert.svelte';
  import Button from '../components/Button/Button.svelte';
  import DropdownMenu from '../components/DropdownMenu/DropdownMenu.svelte';
  import DropdownMenuItem from '../components/DropdownMenu/DropdownMenuItem.svelte';
  import SortableList, { type SortableListReorder } from '../components/SortableList/SortableList.svelte';
  import { content } from '../i18n/groups/content.js';
  import { useLocale, useMessages } from '../i18n/state.svelte.js';
  import { announce } from '../utils/announce.js';
  import BlockRenderer from './BlockRenderer.svelte';
  import { type Block, type BlockDef, type BlockIssue, type BlockSet, type Field, blockText, contentBlocks } from './blocks.js';
  import { BlockConflictError, type BlockDraft, type Draft } from './draft.js';
  import FieldEditor from './FieldEditor.svelte';
  import { duplicateBlock, insertBlock, moveBlock, removeBlock } from './state.js';
  import { dateFormatter } from '../utils/intl.js';

  type AnySet = BlockSet<Readonly<Record<string, BlockDef>>>;

  /** Other attributes go to the root `<section>`. */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'onchange' | 'class' | 'aria-label'> {
    /** Bindable. The document. */
    blocks: Block[];
    /** The block types. Default: the 13 standard content blocks. */
    set?: AnySet;
    /** Accessible name of the editor. */
    label: string;
    /** Every edit. */
    onchange?: (blocks: Block[]) => void;
    /** Keeps edits on this device (see `createBlockDraft`) and offers to restore them after a reload. */
    draft?: BlockDraft;
    /** The version of the document being edited, stored with a draft. */
    version?: string | number;
    /** Shows the Publish button. May return a promise; throw a `BlockConflictError` when the server holds a newer version. */
    onpublish?: (blocks: Block[]) => void | Promise<void>;
    /** `true` shows the document beside the editor as `BlockRenderer` draws it; a snippet draws it your way. */
    preview?: boolean | Snippet<[Block[]]>;
    /** Name of a block type. Default: the built-in names, then the set's `label`, then the type. */
    typeLabel?: (type: string) => string;
    /** Name of a field. Default: the field's `label`, the built-in names, then the field's key. */
    fieldLabel?: (name: string, field: Field) => string;
    /** Name of an option of an `enum` field. Default: the option itself (callout tones are translated). */
    optionLabel?: (name: string, option: string) => string;
    class?: string;
  }

  let {
    blocks = $bindable([]),
    set = contentBlocks as unknown as AnySet,
    label,
    onchange,
    draft,
    version,
    onpublish,
    preview = false,
    typeLabel,
    fieldLabel,
    optionLabel,
    class: className = '',
    ...rest
  }: Props = $props();

  const t = useMessages(content);
  const locale = useLocale();
  const uid = $props.id();
  let root = $state<HTMLElement>();
  const humanize = (key: string) => key.replace(/[-_]+/g, ' ').replace(/^./, (c) => c.toUpperCase());
  const defOf = (type: string) => (Object.hasOwn(set.schema, type) ? set.schema[type] : undefined);
  const typeName = (type: string) =>
    typeLabel?.(type) ?? (Object.hasOwn(t().content.types, type) ? (t().content.types as Record<string, string>)[type] : undefined) ?? defOf(type)?.label ?? humanize(type);
  const fieldName = (name: string, field: Field) =>
    fieldLabel?.(name, field) ?? field.label ?? (t().content.fields as Record<string, string>)[name] ?? humanize(name);
  const optionName = (name: string, option: string) =>
    optionLabel?.(name, option) ?? (name === 'tone' ? (t().content.callout as Record<string, string>)[option] : undefined) ?? option;

  // ── Problems ────────────────────────────────────────────────────────────────
  const issues = $derived(set.validate(blocks));
  /** The field a path points at (`items.1.question` → the `question` field of the list's item). */
  function fieldAt(type: string, path: string): { name: string; field: Field } | undefined {
    let fields: Readonly<Record<string, Field>> | undefined = defOf(type)?.fields;
    let found: { name: string; field: Field } | undefined;
    for (const seg of path.split('.')) {
      if (/^\d+$/.test(seg)) continue;
      const f: Field | undefined = fields?.[seg];
      if (!f) return found;
      found = { name: seg, field: f };
      fields = f.kind === 'list' ? f.item : undefined;
    }
    return found;
  }
  function issueText(i: BlockIssue): string {
    const c = t().content;
    if (i.code === 'unknown-type') return c.issueUnknown(i.type);
    const at = fieldAt(i.type, i.path);
    const name = at ? fieldName(at.name, at.field) : i.path;
    switch (i.code) {
      case 'required': return c.issueRequired(name);
      case 'too-long': return c.issueTooLong(name, i.max ?? 0);
      case 'too-few': return c.issueTooFew(name, i.min ?? 1);
      case 'too-many': return c.issueTooMany(name, i.max ?? 0);
      case 'invalid-url': return c.issueUrl(name);
      case 'invalid-color': return c.issueColor(name);
      default: return c.issueOption(name);
    }
  }
  /** Blocks the person has edited: only those show their problems inside the fields (a new block does not start red). */
  const touched = new SvelteSet<string>();
  const errorsOf = (id: string) =>
    new Map(touched.has(id) ? issues.filter((i) => i.id === id).map((i) => [i.path, issueText(i)] as const) : []);
  function focusBlock(id: string) {
    const first = root?.querySelector<HTMLElement>(`[data-block-id="${CSS.escape(id)}"] :is(input, textarea, button):not([disabled])`);
    first?.focus();
  }

  // ── Edits ───────────────────────────────────────────────────────────────────
  let recover = $state<Draft>();
  function commit(next: Block[]) {
    blocks = next;
    onchange?.(next);
    // While the recovery banner is open the stored draft is the thing the person may still want.
    if (!recover) draft?.save(next, version);
  }
  const nameOfBlock = (b: Block) => {
    const first = blockText(b, set)[0]?.replace(/\s+/g, ' ').trim() ?? '';
    return t().content.blockName(typeName(b.type), first.length > 40 ? `${first.slice(0, 40)}…` : first);
  };

  function update(b: Block, key: string, value: unknown) {
    const next: Block = { ...b, [key]: value };
    // A grid keeps the column count of the strings field it follows (a table's header).
    for (const [k, f] of Object.entries(defOf(b.type)?.fields ?? {})) {
      if (f.kind === 'grid' && f.columnsFrom === key && Array.isArray(value)) {
        const cols = value.length;
        next[k] = (Array.isArray(b[k]) ? (b[k] as unknown[]) : []).map((r) =>
          Array.from({ length: cols }, (_, c) => (Array.isArray(r) && typeof r[c] === 'string' ? r[c] : '')),
        );
      }
    }
    touched.add(b.id);
    commit(blocks.map((x) => (x.id === b.id ? next : x)));
  }

  async function add(type: string) {
    const b = set.create(type) as Block;
    commit(insertBlock(blocks, b));
    announce(t().content.added(typeName(type), blocks.length, blocks.length));
    await tick();
    focusBlock(b.id);
  }
  function duplicate(b: Block) {
    const next = duplicateBlock(blocks, b.id);
    commit(next);
    announce(t().content.duplicated(typeName(b.type), next.findIndex((x) => x.id === b.id) + 2, next.length));
  }
  async function remove(b: Block) {
    commit(removeBlock(blocks, b.id));
    announce(t().content.removed(typeName(b.type)));
    await tick();
    root?.querySelector<HTMLElement>('.ca-block-editor__add button')?.focus();
  }
  function reorder(m: SortableListReorder) {
    commit(moveBlock(blocks, m.from, m.to));
  }
  async function onkeydown(e: KeyboardEvent, b: Block, index: number) {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    const to = index + (e.key === 'ArrowUp' ? -1 : 1);
    if (to < 0 || to >= blocks.length) return;
    const active = document.activeElement as HTMLElement | null;
    commit(moveBlock(blocks, index, to));
    announce(t().content.moved(typeName(b.type), to + 1, blocks.length));
    await tick();
    // A moved node can lose focus: put it back where the person was typing.
    if (active?.isConnected && document.activeElement !== active) active.focus();
  }

  // ── Draft ───────────────────────────────────────────────────────────────────
  onMount(() => {
    const d = draft?.load();
    if (d && JSON.stringify(d.blocks) !== JSON.stringify(blocks)) recover = d;
  });
  const when = (ms: number) => dateFormatter(locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(ms);
  function restore() {
    if (!recover) return;
    const d = recover;
    recover = undefined;
    commit(d.blocks);
    announce(t().content.draftRestored);
  }
  function discard() {
    draft?.clear();
    recover = undefined;
  }

  // ── Publish ─────────────────────────────────────────────────────────────────
  let busy = $state(false);
  let conflict = $state<{ version: string } | undefined>();
  let failed = $state(false);
  async function publish() {
    if (issues.length || busy || !onpublish) return;
    busy = true;
    conflict = undefined;
    failed = false;
    try {
      await onpublish($state.snapshot(blocks) as Block[]);
      draft?.clear();
      announce(t().content.published);
    } catch (e) {
      if (e instanceof BlockConflictError) conflict = { version: e.serverVersion === undefined ? '' : String(e.serverVersion) };
      else failed = true;
    } finally {
      busy = false;
    }
  }
</script>

<section {...rest} bind:this={root} class="ca-block-editor {className}" aria-label={label} data-preview={preview ? '' : undefined}>
  <div class="ca-block-editor__main">
    {#if recover}
      <Alert severity="info" role="status" aria-live="polite">
        <p class="ca-block-editor__note">{t().content.draftFound(when(recover.savedAt))}</p>
        <div class="ca-block-editor__actions">
          <Button size="sm" onclick={restore}>{t().content.draftRestore}</Button>
          <Button size="sm" variant="ghost" onclick={discard}>{t().content.draftDiscard}</Button>
        </div>
      </Alert>
    {/if}
    {#if conflict}
      <Alert severity="error">{t().content.conflict(conflict.version)}</Alert>
    {:else if failed}
      <Alert severity="error">{t().content.publishFailed}</Alert>
    {/if}

    {#if blocks.length === 0}
      <p class="ca-block-editor__empty">{t().content.empty}</p>
    {:else}
      <p class="ca-block-editor__hint">{t().content.moveHint}</p>
      <SortableList items={blocks} getId={(b) => b.id} getLabel={nameOfBlock} onreorder={reorder} label={t().content.blocks}>
        {#snippet item(b, state)}
          {@const def = defOf(b.type)}
          {@const errors = errorsOf(b.id)}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="ca-block-editor__block" data-block-id={b.id} data-block-type={b.type} onkeydown={(e) => onkeydown(e, b, state.index)}>
            <p class="ca-block-editor__type">{typeName(b.type)}</p>
            {#if def}
              {#each Object.entries(def.fields) as [name, field] (name)}
                <FieldEditor
                  {field}
                  {name}
                  value={b[name]}
                  path={name}
                  labelOf={fieldName}
                  optionLabel={optionName}
                  errorOf={(p) => errors.get(p)}
                  columns={field.kind === 'grid' && field.columnsFrom && Array.isArray(b[field.columnsFrom]) ? (b[field.columnsFrom] as unknown[]).length : undefined}
                  onchange={(v) => update(b, name, v)}
                />
              {/each}
            {:else}
              <p class="ca-block-editor__note">{t().content.issueUnknown(b.type)}</p>
            {/if}
          </div>
        {/snippet}
        {#snippet menuItems(b)}
          <DropdownMenuItem onclick={() => duplicate(b)}>{t().content.duplicate}</DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onclick={() => remove(b)}>{t().content.remove}</DropdownMenuItem>
        {/snippet}
      </SortableList>
    {/if}

    <div class="ca-block-editor__add">
      <DropdownMenu side="bottom" align="start">
        {#snippet triggerChild(props)}
          <Button variant="outlined" {...props}><Plus size={16} aria-hidden="true" />{t().content.addBlock}</Button>
        {/snippet}
        {#each set.types as type (type)}
          <DropdownMenuItem onclick={() => add(type)}>{typeName(type)}</DropdownMenuItem>
        {/each}
      </DropdownMenu>
    </div>

    {#if issues.length}
      <div role="group" aria-label={t().content.issuesTitle(issues.length)} class="ca-block-editor__issues">
        <p class="ca-block-editor__issues-title">{t().content.issuesTitle(issues.length)}</p>
        <ul>
          {#each issues as i (`${i.id}:${i.path}:${i.code}`)}
            <li><button type="button" class="ca-block-editor__issue" onclick={() => focusBlock(i.id)}>{t().content.issueIn(typeName(i.type), i.index + 1, issueText(i))}</button></li>
          {/each}
        </ul>
      </div>
    {/if}

    {#if onpublish}
      <div class="ca-block-editor__actions">
        <Button onclick={publish} disabled={issues.length > 0 || busy} loading={busy}>{busy ? t().content.publishing : t().content.publish}</Button>
      </div>
    {/if}
  </div>

  {#if preview}
    <section class="ca-block-editor__preview" aria-label={t().content.preview}>
      {#if typeof preview === 'function'}{@render preview(blocks)}{:else}<BlockRenderer {blocks} />{/if}
    </section>
  {/if}
</section>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  .ca-block-editor { container-type: inline-size; display: grid; gap: var(--ca-space-6); min-width: 0; }
  .ca-block-editor__main { display: flex; flex-direction: column; gap: var(--ca-space-4); min-width: 0; }
  .ca-block-editor__block { display: flex; flex-direction: column; gap: var(--ca-space-3); }
  .ca-block-editor__type { margin: 0; font-size: var(--ca-font-size-caption); font-weight: var(--ca-font-weight-semibold); color: var(--ca-text-secondary); text-transform: uppercase; letter-spacing: 0.04em; }
  .ca-block-editor__hint, .ca-block-editor__empty, .ca-block-editor__note { margin: 0; font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
  .ca-block-editor__actions { display: flex; gap: var(--ca-space-2); flex-wrap: wrap; margin-top: var(--ca-space-2); }
  .ca-block-editor__issues { padding: var(--ca-space-3) var(--ca-space-4); border-radius: var(--ca-radius-md); background: color-mix(in oklab, var(--ca-semantic-warning) 10%, var(--ca-surface-raised)); }
  .ca-block-editor__issues-title { margin: 0 0 var(--ca-space-1); font-weight: var(--ca-font-weight-semibold); color: var(--ca-text-primary); }
  .ca-block-editor__issues ul { margin: 0; padding-left: var(--ca-space-4); }
  .ca-block-editor__issue {
    box-sizing: border-box;
    min-height: var(--ca-touch-target);
    display: inline-flex;
    align-items: center;
    padding: 0;
    border: 0;
    background: transparent;
    text-align: start;
    color: var(--ca-text-primary);
    text-decoration: underline;
    text-underline-offset: calc(var(--ca-space-1) * 0.75);
  }
  .ca-block-editor__preview { min-width: 0; padding: var(--ca-space-4); border: var(--ca-border-width) solid var(--ca-outline-subtle); border-radius: var(--ca-radius-md); background: var(--ca-surface-raised); }
  @container (min-width: 60rem) {
    .ca-block-editor[data-preview] { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: start; }
    .ca-block-editor__preview { position: sticky; top: var(--ca-space-4); }
  }
}
</style>
