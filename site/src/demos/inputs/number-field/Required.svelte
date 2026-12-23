<script lang="ts">
  import { NumberField } from "@codeatlasdev/ui";

  let days = $state<number | null>(30);
</script>

<NumberField label="Days" min={1} max={3650} nullable={false} bind:value={days} />
