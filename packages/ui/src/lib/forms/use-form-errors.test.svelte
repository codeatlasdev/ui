<script lang="ts">
  import TextField from '../components/TextField/TextField.svelte';
  import { useForm } from '../utils/use-form.svelte.js';

  const form = useForm({ name: 'Ana', email: 'ana@example.com' });
  export { form };
</script>

{#each ['name', 'email'] as const as key (key)}
  <TextField
    label={key}
    value={form.fields[key].value}
    error={form.fields[key].error}
    oninput={(v) => form.set(key, v)}
    onblur={() => form.touch(key)}
  />
{/each}
