<script lang="ts">
  import { NumberField } from "@codeatlasdev/ui";
  import { MoneyInput } from "@codeatlasdev/ui/forms";

  const save = () => new Promise<void>((resolve) => setTimeout(resolve, 500));
</script>

<div class="stack">
  <MoneyInput label="Balance" value={125000} onsave={save} />
  <NumberField label="Days" value={30} onsave={save} />
</div>

<style>
  .stack { display: grid; gap: var(--ca-space-3); max-width: 18rem; }
</style>
