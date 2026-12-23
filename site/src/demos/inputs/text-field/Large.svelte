<script lang="ts">
  import { Button, Select, TextField } from "@codeatlasdev/ui";
</script>

<div class="stack">
  <TextField size="lg" label="Email" type="email" />
  <Select size="lg" label="Country" options={[{ value: "br", label: "Brazil" }]} />
  <Button size="lg" fullWidth>Continue</Button>
</div>

<style>
  .stack { display: grid; gap: var(--ca-space-3); max-width: 24rem; }
</style>
