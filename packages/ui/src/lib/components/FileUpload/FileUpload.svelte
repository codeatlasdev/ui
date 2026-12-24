<script lang="ts" module>
  import type { FileRejection, FileStatus, RejectReason, TrayItem, UploadedItem } from './files.js';
  export type { FileRejection, FileStatus, TrayItem, UploadedItem };
</script>

<script lang="ts" generics="R">
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import { fileUpload } from '../../i18n/groups/fileUpload.js';
  import { dropfiles } from '../../actions/dropfiles.js';
  import { Camera, Upload, X, File as FileIcon, Image as ImageIcon } from '@lucide/svelte';
  import { onDestroy, type Snippet } from 'svelte';
  import Button from '../Button/Button.svelte';
  import UploadList from './UploadList.svelte';
  import { UploadQueue, type UploadFn } from './upload-queue.svelte.js';
  import { filePreviews } from '../../utils/file-previews.svelte.js';
  import { SvelteMap } from 'svelte/reactivity';
  import type { HTMLInputAttributes } from 'svelte/elements';
  import { admitFiles, uploadedItem, type FileLimits } from './files.js';
  import { formatBytes } from '../../utils/format.js';
  import { announce } from '../../utils/announce.js';
  import '../field-ring.css';
  import '../bare-button.css';
  import './file-upload.css';
  const t = useMessages(fileUpload);
  const locale = useLocale();

  interface Props
    extends Omit<HTMLInputAttributes, 'type' | 'value' | 'files' | 'class' | 'children' | 'onchange' | 'list'> {
    /**
     * `zone` (default): the labelled drop zone. `trigger`: no zone and no drop; your own button calls `open()` (a
     * "Change photo" beside an avatar), with the same `accept`, `maxSize`, `limits` and refusal messages.
     */
    variant?: 'zone' | 'trigger';
    accept?: string;
    multiple?: boolean;
    maxSize?: number; // bytes
    disabled?: boolean;
    files?: File[];
    label?: string;
    hint?: string;
    /** Show the built-in file list. `false` makes the component a plain picker: `onchange` gets only the files just picked (after `maxSize`), nothing is kept in `files`, and the app renders its own list (upload on pick, progress per file). */
    list?: boolean;
    /**
     * Limits on what is taken, from the picker, a drop or a paste: `count` files at most (those already attached
     * and `inFlight` ones included) and `bytesByMime` sizes by type (`image/*`, `application/pdf`, `*`). A file past
     * a limit is refused with a message, never added, and reported to `onreject`.
     */
    limits?: FileLimits;
    /** Files your app is still uploading (`list={false}` keeps none): they count toward `limits.count`. */
    inFlight?: number;
    /** Called with the files refused by `accept`, `maxSize` or `limits` (the messages are also shown). */
    onreject?: (rejections: FileRejection[]) => void;
    /**
     * The attached files as a tray: a preview for an image, name and size, the state your `status` function
     * returns (progress bar, uploaded, error) and a remove button; refused files show in it with their message.
     * Pass a snippet to draw the rows yourself. Needs `list`.
     */
    tray?: boolean | Snippet<[TrayItem[]]>;
    /** Where the tray reads each file's upload state from: a function of your own `$state`. */
    status?: (file: File) => FileStatus;
    /** Every image needs a description before the attachments are `ready`: the tray shows a field per image. */
    altRequired?: boolean;
    /** `false` while an image still lacks its description (`altRequired`): bind it to disable your Send button. */
    ready?: boolean;
    class?: string;
    /**
     * Sends one file (to a signed URL, an API) and returns what your app keeps. The component runs the queue: progress,
     * retry, remove (aborts), three at a time, results in `value` in the order picked. `files`, `list` and `tray` are
     * not used then.
     */
    upload?: UploadFn<R>;
    /** With `upload`: the uploaded results, the value of the field (bindable). One item when not `multiple`. */
    value?: R[];
    /** How a result shows. Default: a URL string, or an object with `name` / `url` / `type`. */
    itemLabel?: (result: R) => UploadedItem;
    /** A message refuses the file before it is taken: a video's length, an image's size in pixels. */
    validate?: (file: File) => string | null | undefined | Promise<string | null | undefined>;
    /** On a phone, a "Take photo" button that opens the back camera. */
    capture?: boolean;
    /** Takes files pasted anywhere on the page. For a screen with one upload; a paste with focus inside always works. */
    paste?: boolean;
    /** With `upload`: the results are reordered by drag or by keyboard, and `value` keeps the order. */
    reorderable?: boolean;
    /** With `reorderable`: the first result is marked as the cover. */
    cover?: boolean;
    /** The native `<input type="file">`, to read it or click it from your own button (or call `open()`). */
    ref?: HTMLInputElement | null;
    onchange?: (files: File[]) => void;
    /** Your own content of the drop zone, in place of the icon and the hint. */ children?: Snippet;
  }

  let {
    variant = 'zone',
    accept,
    multiple = false,
    maxSize,
    disabled = false,
    files = $bindable([]),
    label,
    hint,
    list = true,
    limits,
    inFlight = 0,
    onreject,
    tray = false,
    status,
    altRequired = false,
    ready = $bindable(true),
    class: className = '',
    ref = $bindable(null),
    onchange,
    children,
    upload,
    value = $bindable([]),
    itemLabel = uploadedItem,
    validate: check,
    capture = false,
    paste = false,
    reorderable = false,
    cover = false,
    ...rest
  }: Props = $props();

  let camera = $state<HTMLInputElement | null>(null);

  const queue = new UploadQueue<R>({
    upload: (file, context) => upload!(file, context),
    ondone: (result, file) => {
      value = multiple ? [...value, result] : [result];
      announce(`${file.name}: ${t().fileUpload.uploaded}`);
    },
    onerror: (message, file) => announce(`${file.name}: ${message || t().fileUpload.failed}`, 'assertive'),
  });
  let destroyed = false;
  /** Picks whose async `validate` has not answered yet. */
  let checking = $state(0);
  onDestroy(() => {
    destroyed = true;
    queue.clear();
  });

  const uid = $props.id();
  const labelId = `${uid}-label`;
  const hintId = `${uid}-hint`;
  const shownHint = $derived(hint ?? accept);

  let dragging = $state(false);
  let rejections = $state<FileRejection[]>([]);
  const errors = $derived(rejections.map((r) => r.message));
  const alts = new SvelteMap<File, string>();
  const previewOf = filePreviews(() => files);
  const showTray = $derived(list && !!tray);

  const trayItems = $derived<TrayItem[]>(
    files.map((file, i) => {
      const alt = alts.get(file) ?? '';
      return {
        key: `${i}-${file.name}-${file.size}-${file.lastModified}`,
        file,
        preview: previewOf(file) ?? null,
        status: status?.(file) ?? {},
        alt,
        missingAlt: altRequired && isImage(file) && alt.trim() === '',
        setAlt: (text: string) => alts.set(file, text),
        remove: () => remove(i),
      };
    })
  );
  $effect.pre(() => {
    ready = !queue.busy && checking === 0 && !trayItems.some((it) => it.missingAlt);
  });

  /** Opens the file picker (no-op while disabled): the handle for a button outside the dropzone. */
  export function open() {
    if (!disabled) ref?.click();
  }

  function message(r: { file: File; reason: RejectReason; limit?: number }): string {
    const m = t().fileUpload;
    if (r.reason === 'check') return '';
    if (r.reason === 'type') return m.wrongType(r.file.name);
    if (r.reason === 'count') return m.tooMany(r.file.name, r.limit ?? 0);
    return m.tooLarge(r.file.name, ((r.limit ?? 0) / 1024 / 1024).toFixed(1));
  }

  /** Takes what the rules allow, shows and reports the rest. The next pick replaces the messages. */
  function validate(picked: FileList | File[]): File[] {
    const held = upload ? value.length + queue.items.length : list ? files.length : 0;
    const taken = held + inFlight;
    const { accepted, rejected } = admitFiles(Array.from(picked), {
      accept,
      maxSize,
      limits,
      // A single-file picker replaces its file, so the one it holds is not "taken".
      taken: !multiple && (list || upload) ? inFlight : taken,
    });
    rejections = rejected.map((r) => ({ file: r.file, reason: r.reason, message: message(r) }));
    if (rejections.length === 0) return accepted;
    onreject?.($state.snapshot(rejections));
    // The tray's rows are alerts of their own; the plain list is not, and with `variant="trigger"` focus is on the
    // app's button, away from it.
    if (!showTray) announce(rejections.map((r) => r.message).join('. '), 'assertive');
    return accepted;
  }

  function pick(picked: FileList | File[] | null) {
    if (!picked) return;
    const valid = validate(picked);
    // Clearing the input lets the same file be picked again (nothing below keeps the FileList).
    if (ref && (upload || !list)) ref.value = '';
    if (camera) camera.value = '';
    if (!check) return take(valid);
    checking++;
    void Promise.all(
      valid.map(async (file) => {
        try {
          return { file, message: await check(file) };
        } catch (error) {
          console.error(error);
          return { file, message: t().fileUpload.checkFailed(file.name) };
        }
      })
    ).then((checked) => {
      checking--;
      if (destroyed) return;
      const refused = checked.filter((c) => c.message).map((c) => ({ file: c.file, reason: 'check' as const, message: c.message! }));
      if (refused.length > 0) {
        rejections = [...rejections, ...refused];
        onreject?.(refused);
        if (!showTray) announce(refused.map((r) => r.message).join('. '), 'assertive');
      }
      take(checked.filter((c) => !c.message).map((c) => c.file));
    });
  }

  function take(valid: File[]) {
    if (upload) {
      if (valid.length === 0) return;
      if (!multiple) queue.clear();
      queue.add(multiple ? valid : valid.slice(0, 1));
      return;
    }
    if (!list) {
      // Plain picker: hand the new files over and forget them.
      onchange?.(valid);
      return;
    }
    if (!multiple) for (const old of files) alts.delete(old);
    files = multiple ? [...files, ...valid] : valid;
    onchange?.(files);
  }

  /** A paste anywhere on the page; one inside the component is already handled. */
  function onpagepaste(e: ClipboardEvent) {
    const pasted = Array.from(e.clipboardData?.files ?? []);
    if (!paste || disabled || e.defaultPrevented || pasted.length === 0) return;
    // Text with a picture (spreadsheet cells) pasted into a field is the field's.
    const field = (e.target as Element).closest?.('input, textarea, [contenteditable]:not([contenteditable="false"])');
    if (field && e.clipboardData?.types.includes('text/plain')) return;
    e.preventDefault();
    pick(pasted);
  }

  function remove(idx: number) {
    alts.delete(files[idx]);
    files = files.filter((_, i) => i !== idx);
    onchange?.(files);
  }

  function isImage(f: File) {
    return f.type.startsWith('image/');
  }
</script>

<svelte:document onpaste={onpagepaste} />

<div
  data-ca-dirty={queue.busy || checking > 0 ? '' : undefined}
  class={['ca-file-upload', className, { 'ca-file-upload--disabled': disabled }]}
  {@attach dropfiles({ onfiles: (picked) => pick(picked), onover: (over) => { dragging = over; }, disabled: disabled || variant === 'trigger' })}
>
  {#if variant === 'zone'}
  <div
    class={['ca-file-upload__zone glass-upload-zone', { 'ca-file-upload__zone--dragging': dragging }]}
    role="button"
    tabindex={disabled ? -1 : 0}
    aria-label={children ? (label ?? t().fileUpload.label) : undefined}
    aria-labelledby={children ? undefined : shownHint ? `${labelId} ${hintId}` : labelId}
    onclick={open}
    onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }}
  >
    {#if children}
      {@render children()}
    {:else}
      <Upload size={24} class="ca-file-upload__icon" />
      <span id={labelId} class="ca-file-upload__label">{label ?? t().fileUpload.label}</span>
      {#if shownHint}
        <span id={hintId} class="ca-file-upload__hint">{shownHint}</span>
      {/if}
    {/if}
  </div>
  {/if}

  {#if capture}
    <div class="ca-file-upload__capture">
      <Button variant="outlined" tone="neutral" fullWidth {disabled} onclick={() => camera?.click()}>
        {#snippet leading()}<Camera size={16} />{/snippet}
        {t().fileUpload.takePhoto}
      </Button>
      <input
        bind:this={camera}
        type="file"
        accept="image/*"
        capture="environment"
        {disabled}
        class="ca-file-upload__input"
        tabindex="-1"
        aria-hidden="true"
        onchange={(e) => pick((e.target as HTMLInputElement).files)}
      />
    </div>
  {/if}

  <input
    {...rest}
    bind:this={ref}
    type="file"
    {accept}
    {multiple}
    {disabled}
    class="ca-file-upload__input"
    tabindex="-1"
    aria-hidden="true"
    onchange={(e) => pick((e.target as HTMLInputElement).files)}
  />

  {#if errors.length > 0 && !showTray}
    <ul class="ca-file-upload__errors">
      {#each errors as err}
        <li>{err}</li>
      {/each}
    </ul>
  {/if}

  {#if upload}
    {#if value.length > 0 || queue.items.length > 0}
      <UploadList
        {value}
        {queue}
        {itemLabel}
        large={!multiple || reorderable}
        {reorderable}
        {cover}
        {disabled}
        label={label ?? t().fileUpload.tray}
        onchange={(next) => (value = next)}
      />
    {/if}
  {:else if showTray && (files.length > 0 || rejections.length > 0)}
    {#if typeof tray === 'function'}
      {@render tray(trayItems)}
    {:else}
      <ul class="ca-file-upload__tray" aria-label={t().fileUpload.tray}>
        {#each trayItems as it (it.key)}
          {@const st = it.status}
          {@const altId = `${uid}-alt-${it.key}`}
          <li class="ca-file-upload__attachment" data-state={st.state}>
            <div class="ca-file-upload__thumb">
              {#if it.preview}
                <img src={it.preview} alt="" class="ca-file-upload__preview" />
              {:else}
                <FileIcon size={20} class="ca-file-upload__file-icon" />
              {/if}
            </div>
            <div class="ca-file-upload__attachment-body">
              <span class="ca-file-upload__file-name">{it.file.name}</span>
              <span class="ca-file-upload__file-size">{formatBytes(it.file.size, { locale: locale() })}</span>
              {#if st.state === 'uploading' || st.state === 'queued'}
                <progress
                  class="ca-file-upload__progress"
                  max="1"
                  value={st.state === 'uploading' ? st.progress : undefined}
                  aria-label={t().fileUpload.progress(it.file.name)}
                ></progress>
                <span class="ca-file-upload__status">{t().fileUpload.uploading}</span>
              {:else if st.state === 'done'}
                <span class="ca-file-upload__status">{t().fileUpload.uploaded}</span>
              {:else if st.state === 'error'}
                <span class="ca-file-upload__status ca-file-upload__status--error" role="alert">{st.error ?? t().fileUpload.failed}</span>
              {/if}
              {#if altRequired && isImage(it.file)}
                <label class="ca-file-upload__alt-label" for={altId}>{t().fileUpload.altLabel(it.file.name)}</label>
                <input
                  id={altId}
                  class="ca-file-upload__alt" data-ca-field-ring={it.missingAlt ? 'error' : ''}
                  type="text"
                  required
                  placeholder={t().fileUpload.altPlaceholder}
                  value={it.alt}
                  aria-invalid={it.missingAlt ? 'true' : undefined}
                  aria-describedby={it.missingAlt ? `${uid}-alt-hint` : undefined}
                  oninput={(e) => it.setAlt((e.currentTarget as HTMLInputElement).value)}
                />
              {/if}
            </div>
            <button type="button" class="ca-file-upload__remove ca-x-bare-button" aria-label={t().fileUpload.remove(it.file.name)} onclick={it.remove}>
              <X size={14} />
            </button>
          </li>
        {/each}
        {#each rejections as r (r.file)}
          <li class="ca-file-upload__attachment" data-state="error">
            <div class="ca-file-upload__thumb"><FileIcon size={20} class="ca-file-upload__file-icon" /></div>
            <div class="ca-file-upload__attachment-body">
              <span class="ca-file-upload__file-name">{r.file.name}</span>
              <span class="ca-file-upload__status ca-file-upload__status--error" role="alert">{r.message}</span>
            </div>
            <button type="button" class="ca-file-upload__remove ca-x-bare-button" aria-label={t().fileUpload.dismiss(r.file.name)} onclick={() => { rejections = rejections.filter((x) => x !== r); }}>
              <X size={14} />
            </button>
          </li>
        {/each}
      </ul>
      {#if !ready}
        <p id="{uid}-alt-hint" class="ca-file-upload__alt-hint" role="status">{t().fileUpload.altMissing}</p>
      {/if}
    {/if}
  {:else if list && !upload && files.length > 0}
    <ul class="ca-file-upload__list">
      {#each files as f, i}
        <li class="ca-file-upload__file">
          {#if isImage(f)}
            <ImageIcon size={16} class="ca-file-upload__file-icon" />
          {:else}
            <FileIcon size={16} class="ca-file-upload__file-icon" />
          {/if}
          <span class="ca-file-upload__file-name">{f.name}</span>
          <span class="ca-file-upload__file-size">{formatBytes(f.size, { locale: locale() })}</span>
          <button type="button" class="ca-file-upload__remove ca-x-bare-button" aria-label={t().fileUpload.remove(f.name)} onclick={() => remove(i)}>
            <X size={14} />
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</div>

