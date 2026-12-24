<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { FileText, X, TriangleAlert } from '@lucide/svelte';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import { composer } from '../../i18n/groups/composer.js';
  import { formatBytes } from '../../utils/format.js';
  const t = useMessages(composer);
  const locale = useLocale();

  /**
   * ComposerAttachment: one chip of a composer's attachment strip: a thumbnail (an image `preview` URL) or a file
   * icon, the name and size, an upload `progress` bar, an `error` and a remove button. `MessageComposer` draws one
   * per file it holds; use it yourself in the `attachments` slot for uploads that live on a server.
   *
   * Usage:
   *   <ComposerAttachment name="plan.pdf" size={48213} progress={0.4} onremove={cancel} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'role' | 'aria-label'> {
    name: string;
    /** Size in bytes. */
    size?: number;
    /** Object URL or address of a thumbnail (an image). */
    preview?: string;
    /** Upload progress from 0 to 1. Hidden when undefined; the chip is idle at 1. */
    progress?: number;
    /** What went wrong. Shown in the error colour, in place of the progress. */
    error?: string;
    /** The remove button was pressed. */
    onremove?: () => void;
    class?: string;
  }
  let { name, size, preview, progress, error, onremove, class: className = '', ...rest }: Props = $props();

  const pct = $derived(progress === undefined ? undefined : Math.round(Math.min(1, Math.max(0, progress)) * 100));
  const busy = $derived(!error && pct !== undefined && pct < 100);
</script>

<div {...rest} class={['ca-attach', className, { 'ca-attach--error': !!error }]} role="group" aria-label={name}>
  <span class="ca-attach__thumb" aria-hidden="true">
    {#if preview}<img src={preview} alt="" draggable="false" />{:else}<FileText size={18} />{/if}
  </span>
  <span class="ca-attach__meta">
    <span class="ca-attach__name">{name}</span>
    {#if error}
      <span class="ca-attach__sub ca-attach__sub--error"><TriangleAlert size={12} aria-hidden="true" />{error}</span>
    {:else if size !== undefined}
      <span class="ca-attach__sub">{formatBytes(size, { locale: locale() })}</span>
    {/if}
  </span>
  {#if busy && pct !== undefined}
    <span class="ca-attach__bar" role="progressbar" aria-label={t().composer.uploading(pct)} aria-valuemin="0" aria-valuemax="100" aria-valuenow={pct}>
      <span style="--_attach-pct:{pct}%"></span>
    </span>
  {/if}
  {#if onremove}
    <button type="button" class="ca-attach__remove" aria-label={t().composer.removeAttachment(name)} onclick={onremove}>
      <X size={14} aria-hidden="true" />
    </button>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-attach {
      position: relative;
      display: flex;
      align-items: center;
      gap: var(--ca-space-2);
      max-inline-size: var(--ca-attach-max-width, 14rem);
      min-inline-size: 0;
      padding: var(--ca-space-1) var(--ca-space-1) var(--ca-space-1) var(--ca-space-1);
      border-radius: var(--ca-radius-md);
      background: var(--ca-surface-raised);
      box-shadow: inset 0 0 0 1px var(--ca-outline-default);
      overflow: hidden;
      font-size: var(--ca-font-size-caption);
    }
    .ca-attach--error { box-shadow: inset 0 0 0 1px var(--ca-semantic-error); }
    .ca-attach__thumb {
      flex: none;
      display: grid;
      place-items: center;
      inline-size: var(--ca-attach-thumb-size, 2rem);
      block-size: var(--ca-attach-thumb-size, 2rem);
      border-radius: var(--ca-radius-sm);
      background: var(--ca-action-hover);
      color: var(--ca-text-secondary);
      overflow: hidden;
    }
    .ca-attach__thumb img { inline-size: 100%; block-size: 100%; object-fit: cover; }
    .ca-attach__meta { flex: 1; display: flex; flex-direction: column; min-inline-size: 0; }
    .ca-attach__name, .ca-attach__sub { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ca-attach__name { font-weight: var(--ca-font-weight-semibold); }
    .ca-attach__sub { display: inline-flex; align-items: center; gap: var(--ca-space-1); color: var(--ca-text-secondary); }
    .ca-attach__sub--error { color: var(--ca-semantic-error); }
    .ca-attach__bar {
      position: absolute;
      inset-inline: 0;
      inset-block-end: 0;
      block-size: calc(var(--ca-border-width-strong) * 1.5);
      background: var(--ca-outline-subtle);
    }
    .ca-attach__bar > span { display: block; inline-size: var(--_attach-pct); block-size: 100%; background: var(--ca-brand-main); }
    .ca-attach__remove {
      appearance: none;
      flex: none;
      display: grid;
      place-items: center;
      inline-size: var(--ca-attach-remove-size, 1.5rem);
      block-size: var(--ca-attach-remove-size, 1.5rem);
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: var(--ca-radius-pill);
      background: none;
      color: var(--ca-text-secondary);
      cursor: pointer;
    }
    .ca-attach__remove:hover { background: var(--ca-action-hover); color: var(--ca-text-primary); }
    @media (pointer: coarse) {
      .ca-attach__remove { inline-size: var(--ca-touch-target); block-size: var(--ca-touch-target); }
    }
    @media (forced-colors: active) {
      .ca-attach { border: 1px solid CanvasText; }
      .ca-attach__bar > span { background: Highlight; }
    }
}
</style>
