<script lang="ts">
  import { Combobox } from "@codeatlasdev/ui";

  const sizes = Array.from({ length: 200 }, (_, i) => ({ value: String(i), label: `${40 + i} x ${20 + i} mm` }));
  let size = $state("");
</script>

<Combobox inline virtualize label="Size" name="size" options={sizes} bind:value={size} />
