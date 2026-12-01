<script lang="ts" module>
  import type { RejectReason } from './files.js';

  /** A file that was refused, with the reason and a message in the active language. */
  export interface FileRejection {
    file: File;
    reason: RejectReason;
    message: string;
  }

  /** How one attachment is doing: your app owns it (`status` prop), the tray only shows it. */
  export interface FileStatus {
    /** `queued`, `uploading`, `done` or `error`. Default: none, the file is just attached. */
    state?: 'queued' | 'uploading' | 'done' | 'error';
    /** 0 to 1 while `uploading`: a progress bar. Without it the bar is indeterminate. */
    progress?: number;
    /** The message for `error`. */
    error?: string;
  }

  /** One row of the tray, as the `tray` snippet receives it. */
  export interface TrayItem {
    key: string;
    file: File;
    /** An object URL for an image (revoked when it leaves the tray), else `null`. */
    preview: string | null;
    status: FileStatus;
    /** The description of an image (`altRequired`). */
    alt: string;
    /** An image still without the description `altRequired` asks for. */
    missingAlt: boolean;
    setAlt: (text: string) => void;
    remove: () => void;
  }
</script>

<script lang="ts">
  import { useMessages } from '../../i18n/state.svelte.js';
  import { fileUpload } from '../../i18n/groups/fileUpload.js';
  import { dropfiles } from '../../actions/dropfiles.js';
  import { Upload, X, File as FileIcon, Image as ImageIcon } from '@lucide/svelte';
  import { onDestroy, type Snippet } from 'svelte';
  import { SvelteMap } from 'svelte/reactivity';
  import type { HTMLInputAttributes } from 'svelte/elements';
  import { admitFiles, type FileLimits } from './files.js';
  const t = useMessages(fileUpload);

  interface Props
    extends Omit<HTMLInputAttributes, 'type' | 'value' | 'files' | 'class' | 'children' | 'onchange' | 'list'> {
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
    /** The native `<input type="file">`, to read it or click it from your own button (or call `open()`). */
    ref?: HTMLInputElement | null;
    onchange?: (files: File[]) => void;
    children?: Snippet;
  }

  let {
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
    ...rest
  }: Props = $props();

  const uid = $props.id();
  const labelId = `${uid}-label`;
  const hintId = `${uid}-hint`;
  const shownHint = $derived(hint ?? accept);

  let dragging = $state(false);
  let rejections = $state<FileRejection[]>([]);
  const errors = $derived(rejections.map((r) => r.message));
  const alts = new SvelteMap<File, string>();
  const previews = new Map<File, string>();
  const showTray = $derived(list && !!tray);

  function previewOf(f: File): string | null {
    if (!isImage(f)) return null;
    let url = previews.get(f);
    if (!url) previews.set(f, (url = URL.createObjectURL(f)));
    return url;
  }
  function forget(f: File) {
    const url = previews.get(f);
    if (url) URL.revokeObjectURL(url);
    previews.delete(f);
    alts.delete(f);
  }
  onDestroy(() => {
    for (const url of previews.values()) URL.revokeObjectURL(url);
  });

  const trayItems = $derived<TrayItem[]>(
    files.map((file, i) => {
      const alt = alts.get(file) ?? '';
      return {
        key: `${i}-${file.name}-${file.size}-${file.lastModified}`,
        file,
        preview: previewOf(file),
        status: status?.(file) ?? {},
        alt,
        missingAlt: altRequired && isImage(file) && alt.trim() === '',
        setAlt: (text: string) => alts.set(file, text),
        remove: () => remove(i),
      };
    })
  );
  $effect.pre(() => {
    ready = !trayItems.some((it) => it.missingAlt);
  });

  /** Opens the file picker (no-op while disabled): the handle for a button outside the dropzone. */
  export function open() {
    if (!disabled) ref?.click();
  }

  function message(r: { file: File; reason: RejectReason; limit?: number }): string {
    const m = t().fileUpload;
    if (r.reason === 'type') return m.wrongType(r.file.name);
    if (r.reason === 'count') return m.tooMany(r.file.name, r.limit ?? 0);
    return m.tooLarge(r.file.name, ((r.limit ?? 0) / 1024 / 1024).toFixed(1));
  }

  /** Takes what the rules allow, shows and reports the rest. The next pick replaces the messages. */
  function validate(picked: FileList | File[]): File[] {
    const taken = (list ? files.length : 0) + inFlight;
    const { accepted, rejected } = admitFiles(Array.from(picked), {
      accept,
      maxSize,
      limits,
      // A single-file picker replaces its file, so the one it holds is not "taken".
      taken: !multiple && list ? inFlight : taken,
    });
    rejections = rejected.map((r) => ({ file: r.file, reason: r.reason, message: message(r) }));
    if (rejections.length > 0) onreject?.($state.snapshot(rejections));
    return accepted;
  }

  function pick(picked: FileList | File[] | null) {
    if (!picked) return;
    const valid = validate(picked);
    if (!list) {
      // Plain picker: hand the new files over and forget them. Clearing the input lets the same file be picked again.
      if (ref) ref.value = '';
      onchange?.(valid);
      return;
    }
    if (!multiple) for (const old of files) forget(old);
    files = multiple ? [...files, ...valid] : valid;
    onchange?.(files);
  }

  function remove(idx: number) {
    forget(files[idx]);
    files = files.filter((_, i) => i !== idx);
    onchange?.(files);
  }

  function isImage(f: File) {
    return f.type.startsWith('image/');
  }
</script>

<div
  class="ca-file-upload {className}"
  class:ca-file-upload--disabled={disabled}
  use:dropfiles={{ onfiles: (picked) => pick(picked), onover: (over) => { dragging = over; }, disabled }}
>
  <div
    class="ca-file-upload__zone glass-upload-zone"
    class:ca-file-upload__zone--dragging={dragging}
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

  {#if showTray && (files.length > 0 || rejections.length > 0)}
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
              <span class="ca-file-upload__file-size">{(it.file.size / 1024).toFixed(0)} KB</span>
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
                  class="ca-file-upload__alt"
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
            <button type="button" class="ca-file-upload__remove" aria-label={t().fileUpload.remove(it.file.name)} onclick={it.remove}>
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
            <button type="button" class="ca-file-upload__remove" aria-label={t().fileUpload.dismiss(r.file.name)} onclick={() => { rejections = rejections.filter((x) => x !== r); }}>
              <X size={14} />
            </button>
          </li>
        {/each}
      </ul>
      {#if !ready}
        <p id="{uid}-alt-hint" class="ca-file-upload__alt-hint" role="status">{t().fileUpload.altMissing}</p>
      {/if}
    {/if}
  {:else if list && files.length > 0}
    <ul class="ca-file-upload__list">
      {#each files as f, i}
        <li class="ca-file-upload__file">
          {#if isImage(f)}
            <ImageIcon size={16} class="ca-file-upload__file-icon" />
          {:else}
            <FileIcon size={16} class="ca-file-upload__file-icon" />
          {/if}
          <span class="ca-file-upload__file-name">{f.name}</span>
          <span class="ca-file-upload__file-size">{(f.size / 1024).toFixed(0)} KB</span>
          <button
            type="button"
            class="ca-file-upload__remove"
            aria-label={t().fileUpload.remove(f.name)}
            onclick={() => remove(i)}
          >
            <X size={14} />
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-file-upload {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-2);
    }

    .ca-file-upload__zone {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--ca-space-2);
      padding: var(--ca-space-8) var(--ca-space-6);
      border-radius: var(--ca-radius-lg);
      border: var(--ca-border-width-strong) dashed var(--ca-outline-subtle);
      cursor: pointer;
      text-align: center;
      transition:
        border-color var(--ca-paint-fast) var(--ca-ease-standard),
        background var(--ca-paint-fast) var(--ca-ease-standard);
      outline: none;
    }

    .ca-file-upload__zone:hover {
      border-color: var(--ca-brand-main);
      background: color-mix(in oklab, var(--ca-brand-main) 5%, transparent);
    }
    .ca-file-upload__zone:focus-visible {
      border-color: var(--ca-focus-ring);
      background: color-mix(in oklab, var(--ca-brand-main) 5%, transparent);
      outline: var(--ca-border-width-focus) solid var(--ca-focus-ring);
      outline-offset: var(--ca-focus-ring-offset);
    }

    .ca-file-upload__zone--dragging {
      border-color: var(--ca-brand-main);
      background: color-mix(in oklab, var(--ca-brand-main) 8%, transparent);
    }

    .ca-file-upload__input {
      position: absolute;
      inset: 0;
      opacity: 0;
      width: 0;
      height: 0;
      pointer-events: none;
    }

    :global(.ca-file-upload__icon) {
      color: var(--ca-text-hint);
    }

    .ca-file-upload__label {
      font-size: var(--ca-font-size-label);
      font-weight: var(--ca-font-weight-medium);
      color: var(--ca-text-primary);
    }
    .ca-file-upload--disabled .ca-file-upload__label { color: var(--ca-text-secondary); }

    .ca-file-upload__hint {
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-hint);
    }

    .ca-file-upload--disabled .ca-file-upload__zone {
      /* No opacity: it would drop the label below 4.5:1. Muted text + border convey the state. */
      border-style: dashed;
      background: var(--ca-action-disabled-bg);
      cursor: not-allowed;
      pointer-events: none;
    }

    .ca-file-upload__errors {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-1);
    }

    .ca-file-upload__errors li {
      font-size: var(--ca-font-size-caption);
      color: var(--ca-semantic-error);
    }

    .ca-file-upload__list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-1);
    }

    .ca-file-upload__file {
      display: flex;
      align-items: center;
      gap: var(--ca-space-2);
      padding: var(--ca-space-2) var(--ca-space-3);
      border-radius: var(--ca-radius-sm);
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      background: var(--ca-action-hover);
    }

    :global(.ca-file-upload__file-icon) {
      color: var(--ca-text-hint);
      flex-shrink: 0;
    }

    .ca-file-upload__file-name {
      flex: 1;
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-primary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .ca-file-upload__file-size {
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-hint);
      flex-shrink: 0;
    }

    .ca-file-upload__remove {
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: none;
      border: none;
      cursor: pointer;
      color: var(--ca-text-hint);
      padding: var(--ca-space-0-5);
      border-radius: var(--ca-radius-xs);
      transition: color var(--ca-paint-fast) var(--ca-ease-standard);
    }

    .ca-file-upload__remove:hover {
      color: var(--ca-semantic-error);
    }

    /* Tray: a row per attachment with a preview, its state, and the description an image needs. */
    .ca-file-upload__tray {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-2);
    }
    .ca-file-upload__attachment {
      display: flex;
      align-items: flex-start;
      gap: var(--ca-space-3);
      padding: var(--ca-space-2) var(--ca-space-3);
      border-radius: var(--ca-radius-md);
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      background: var(--ca-action-hover);
    }
    .ca-file-upload__attachment[data-state="error"] {
      border-color: var(--ca-semantic-error);
    }
    .ca-file-upload__thumb {
      flex: none;
      display: grid;
      place-items: center;
      width: var(--ca-touch-target);
      height: var(--ca-touch-target);
      border-radius: var(--ca-radius-sm);
      background: var(--ca-surface-sunken);
      overflow: hidden;
    }
    .ca-file-upload__preview {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .ca-file-upload__attachment-body {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-1);
    }
    .ca-file-upload__progress {
      width: 100%;
      height: var(--ca-space-1);
      accent-color: var(--ca-brand-fill);
    }
    .ca-file-upload__status {
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
    }
    .ca-file-upload__status--error { color: var(--ca-semantic-error); }
    .ca-file-upload__alt-label {
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
    }
    .ca-file-upload__alt {
      width: 100%;
      box-sizing: border-box;
      min-height: var(--ca-touch-target);
      padding: 0 var(--ca-space-2-5);
      border-radius: var(--ca-field-radius, var(--ca-radius-control));
      border: var(--ca-field-border-width, var(--ca-border-width)) solid var(--ca-field-border-color);
      background: var(--ca-field-bg);
      color: var(--ca-text-primary);
      font: inherit;
      font-size: var(--ca-input-font-size);
    }
    .ca-file-upload__alt[aria-invalid="true"] { border-color: var(--ca-semantic-error); }
    .ca-file-upload__alt-hint {
      margin: 0;
      font-size: var(--ca-font-size-caption);
      color: var(--ca-semantic-error);
    }
    @media (pointer: coarse) {
      .ca-file-upload__remove { min-width: var(--ca-touch-target); min-height: var(--ca-touch-target); }
    }
}
</style>
