<script lang="ts">
  import NumberField from '../../../components/NumberField/NumberField.svelte';
  import TextField from '../../../components/TextField/TextField.svelte';
  import { useLocale } from '../../../i18n/state.svelte.js';
  import type { Field } from '../fields.js';

  /** The arguments the person may change before saying yes. */
  let { fields, values, edited }: {
    fields: Field[];
    values: Record<string, unknown>;
    edited: Record<string, string | number>;
  } = $props();

  const locale = useLocale();
</script>

<div class="ca-chat-approval__edit">
  {#each fields as field (field.key)}
    {#if typeof values[field.key] === 'number'}
      <NumberField
        label={field.label}
        value={Number(edited[field.key] ?? values[field.key])}
        format={field.currency ? { style: 'currency', currency: field.currency } : undefined}
        locale={locale()}
        nullable={false}
        steppers={false}
        onchange={(value) => value !== null && (edited[field.key] = value)}
      />
    {:else}
      <TextField
        label={field.label}
        value={String(edited[field.key] ?? values[field.key] ?? '')}
        oninput={(value) => (edited[field.key] = value)}
      />
    {/if}
  {/each}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-chat-approval__edit { display: grid; gap: var(--ca-space-2); }
}
</style>
