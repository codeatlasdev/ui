<script lang="ts">
  /** Internal: a field whose value is one piece of text (or a number kept as it was), with `{{` suggestions when there are variables. */
  import TextArea from '../components/TextArea/TextArea.svelte';
  import TextField from '../components/TextField/TextField.svelte';
  import type { Variable } from '../editor/rich.js';
  import type { Field } from './blocks.js';
  import { variableField } from './parts.js';

  interface Props {
    kind: Field['kind'];
    label: string;
    value: unknown;
    error?: string;
    onchange: (value: unknown) => void;
    variables?: readonly Variable[];
  }
  let { kind, label, value, error, onchange, variables }: Props = $props();

  const lined = $derived(kind === 'text' || kind === 'code');
  /** A number or colour field takes no variable. */
  const written = $derived(lined || kind === 'short' || kind === 'plain' || kind === 'url');
  const text = $derived(typeof value === 'string' || typeof value === 'number' ? String(value) : '');
  const mono = $derived(kind === 'code' ? 'ca-field-editor__mono' : '');
  /** A number saved as a number stays one. */
  const put = (v: string) => onchange(typeof value === 'number' && /^\d+$/.test(v) ? Number(v) : v);

  $effect(() => {
    if (written && variables?.length) variableField.load();
  });
</script>

{#if written && variables?.length && variableField.current}
  <variableField.current {kind} {label} value={text} oninput={put} {error} {variables} class={mono} />
{:else if lined}
  <TextArea {label} value={text} oninput={put} {error} rows={kind === 'code' ? 6 : 3} class={mono} />
{:else}
  <TextField {label} value={text} oninput={put} {error} inputmode={kind === 'url' ? 'url' : kind === 'number' ? 'numeric' : undefined} />
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  :global(.ca-field-editor__mono textarea) { font-family: var(--ca-font-mono); }
}
</style>
