<script lang="ts" generics="R">
  import { File as FileIcon, RotateCcw, X } from '@lucide/svelte';
  import '../bare-button.css';
  import SortableList, { type SortableListReorder } from '../SortableList/SortableList.svelte';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import { fileUpload } from '../../i18n/groups/fileUpload.js';
  import { formatBytes } from '../../utils/format.js';
  import { filePreviews } from '../../utils/file-previews.svelte.js';
  import { safeHref } from '../Chat/chat.js';
  import type { UploadedItem } from './files.js';
  import type { UploadItem, UploadQueue } from './upload-queue.svelte.js';

  interface Props {
    value: R[];
    queue: UploadQueue<R>;
    itemLabel: (result: R) => UploadedItem;
    /** Large previews: a single image, or a gallery. */
    large: boolean;
    reorderable: boolean;
    cover: boolean;
    disabled: boolean;
    label: string;
    onchange: (value: R[]) => void;
  }

  let { value, queue, itemLabel, large, reorderable, cover, disabled, label, onchange }: Props = $props();
  const t = useMessages(fileUpload);
  const locale = useLocale();
  const previewOf = filePreviews(() => queue.items.map((it) => it.file));

  const ids = new WeakMap<object, string>();
  let next = 0;
  /** Stable across reorders: by the result itself, or by its text when it is one. */
  function idOf(result: R): string {
    if (typeof result !== 'object' || result === null) return String(result);
    let id = ids.get(result);
    if (!id) ids.set(result, (id = `u${++next}`));
    return id;
  }

  /** A result picked twice gives the same text twice: its occurrence keeps the key unique. */
  const rows = $derived.by(() => {
    const seen: Record<string, number> = Object.create(null);
    return value.map((result) => {
      const id = idOf(result);
      const n = (seen[id] = (seen[id] ?? 0) + 1);
      return { key: `${n}:${id}`, result };
    });
  });

  const isImage = (it: UploadedItem) =>
    !!it.url && (it.type ? it.type.startsWith('image/') : /\.(avif|gif|jpe?g|png|svg|webp)([?#]|$)/i.test(it.url));

  /** A url from an API is data: only http(s), relative and `blob:` ones are linked. */
  const linkOf = (url: string | undefined) => (url?.startsWith('blob:') ? url : safeHref(url));

  const remove = (index: number) => onchange(value.filter((_, i) => i !== index));

  function move({ from, to }: SortableListReorder) {
    const out = [...value];
    out.splice(to, 0, ...out.splice(from, 1));
    onchange(out);
  }
</script>

{#snippet done(result: R, index: number)}
  {@const it = itemLabel(result)}
  {@const href = linkOf(it.url)}
  <div class="ca-file-upload__uploaded">
    <div class={['ca-file-upload__thumb', { 'ca-file-upload__thumb--large': large }]}>
      {#if isImage(it)}
        <img src={it.url} alt="" class="ca-file-upload__preview" />
      {:else}
        <FileIcon size={20} class="ca-file-upload__file-icon" />
      {/if}
    </div>
    <span class="ca-file-upload__attachment-body">
      {#if href}
        <a class="ca-file-upload__file-name" {href} target="_blank" rel="noreferrer">{it.name}</a>
      {:else}
        <span class="ca-file-upload__file-name">{it.name}</span>
      {/if}
      {#if cover && index === 0}<span class="ca-file-upload__cover">{t().fileUpload.cover}</span>{/if}
    </span>
    <button type="button" class="ca-file-upload__remove ca-x-bare-button" {disabled} aria-label={t().fileUpload.remove(it.name)} onclick={() => remove(index)}>
      <X size={14} />
    </button>
  </div>
{/snippet}

{#if reorderable && value.length > 1}
  <SortableList items={rows} getId={(r) => r.key} getLabel={(r) => itemLabel(r.result).name} {label} onreorder={move} dragDisabled={disabled}>
    {#snippet item(entry, row)}{@render done(entry.result, row.index)}{/snippet}
  </SortableList>
{/if}
<ul class="ca-file-upload__tray" aria-label={t().fileUpload.tray}>
  {#if !reorderable || value.length <= 1}
    {#each rows as { key, result }, i (key)}
      <li class="ca-file-upload__attachment">{@render done(result, i)}</li>
    {/each}
  {/if}
  {#each queue.items as it (it.id)}
    {@const preview = previewOf(it.file)}
    <li class="ca-file-upload__attachment" data-state={it.state}>
      <div class={['ca-file-upload__thumb', { 'ca-file-upload__thumb--large': large }]}>
        {#if preview}
          <img src={preview} alt="" class="ca-file-upload__preview" />
        {:else}
          <FileIcon size={20} class="ca-file-upload__file-icon" />
        {/if}
      </div>
      <div class="ca-file-upload__attachment-body">
        <span class="ca-file-upload__file-name">{it.file.name}</span>
        <span class="ca-file-upload__file-size">{formatBytes(it.file.size, { locale: locale() })}</span>
        {#if it.state === 'error'}
          <span class="ca-file-upload__status ca-file-upload__status--error" role="alert">{it.error || t().fileUpload.failed}</span>
        {:else if it.state === 'done'}
          <span class="ca-file-upload__status">{t().fileUpload.uploaded}</span>
        {:else}
          <progress class="ca-file-upload__progress" max="1" value={it.progress} aria-label={t().fileUpload.progress(it.file.name)}></progress>
          <span class="ca-file-upload__status">
            {t().fileUpload.uploading}{#if it.progress !== undefined}{' '}{Math.round(it.progress * 100)}%{/if}
          </span>
        {/if}
      </div>
      {#if it.state === 'error'}
        <button type="button" class="ca-file-upload__remove ca-x-bare-button" aria-label={t().fileUpload.retry(it.file.name)} onclick={() => queue.retry(it.id)}>
          <RotateCcw size={14} />
        </button>
      {/if}
      <button type="button" class="ca-file-upload__remove ca-x-bare-button" aria-label={t().fileUpload.remove(it.file.name)} onclick={() => queue.remove(it.id)}>
        <X size={14} />
      </button>
    </li>
  {/each}
</ul>
