<script lang="ts">
  /** Internal: the editor of an `image` field: an address, typed or uploaded, with progress, error and retry. */
  import { onDestroy } from 'svelte';
  import { Upload } from '@lucide/svelte';
  import Button from '../components/Button/Button.svelte';
  import Progress from '../components/Progress/Progress.svelte';
  import TextField from '../components/TextField/TextField.svelte';
  import { blockFields } from '../i18n/groups/blockFields.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import { markdownHref } from '../markdown/safe.js';
  import type { Field } from './blocks.js';

  interface Props {
    field: Extract<Field, { kind: 'image' }>;
    label: string;
    value: string;
    error?: string;
    onchange: (value: string) => void;
  }
  let { field, label, value, error, onchange }: Props = $props();

  const f = useMessages(blockFields);
  let picker = $state<HTMLInputElement>();
  let file = $state.raw<File>();
  let fraction = $state<number>();
  let busy = $state(false);
  let failed = $state(false);
  let alive = true;
  onDestroy(() => (alive = false));
  const shown = $derived(value ? markdownHref(value) : undefined);

  async function send(next: File) {
    const before = value;
    [file, fraction, busy, failed] = [next, undefined, true, false];
    try {
      const url = await field.upload(next, (done) => (fraction = done));
      // An address typed meanwhile wins over the upload.
      if (alive && value === before) onchange(url);
    } catch {
      failed = true;
    } finally {
      busy = false;
    }
  }
</script>

<div class="ca-field-editor__image">
  <TextField {label} {value} {error} oninput={onchange} inputmode="url" />
  {#if shown}<img class="ca-field-editor__thumb" src={shown} alt="" />{/if}
  <input
    bind:this={picker}
    type="file"
    accept={field.accept ?? 'image/*'}
    aria-label={f().blockFields.uploadFor(label)}
    hidden
    tabindex="-1"
    onchange={(e) => {
      const next = e.currentTarget.files?.[0];
      if (next) void send(next);
      e.currentTarget.value = '';
    }}
  />
  {#if busy}
    <Progress label={f().blockFields.uploading} indeterminate={fraction === undefined} value={Math.round((fraction ?? 0) * 100)} />
  {:else}
    {#if failed && file}
      <p class="ca-field-editor__failed" role="alert">{f().blockFields.uploadFailed}</p>
      <div><Button variant="outlined" size="sm" onclick={() => file && send(file)}>{f().blockFields.uploadRetry}</Button></div>
    {/if}
    <div>
      <Button variant="outlined" size="sm" aria-label={f().blockFields.uploadFor(label)} onclick={() => picker?.click()}>
        {#snippet leading()}<Upload size={16} aria-hidden="true" />{/snippet}
        {f().blockFields.upload}
      </Button>
    </div>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  .ca-field-editor__image { display: flex; flex-direction: column; gap: var(--ca-space-2); min-width: 0; }
  .ca-field-editor__thumb {
    inline-size: fit-content;
    max-inline-size: 100%;
    max-block-size: var(--ca-field-editor-thumb-max-height, 8rem);
    border-radius: var(--ca-radius-md);
  }
  .ca-field-editor__failed { margin: 0; color: var(--ca-semantic-error); font-size: var(--ca-font-size-body2); }
}
</style>
