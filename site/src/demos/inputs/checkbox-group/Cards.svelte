<script lang="ts">
  import { CheckboxGroup } from "@codeatlasdev/ui";

  const formats = [
    { value: "full", label: "Full screen", meta: "R$ 90 / week", description: "The whole TV for 15 seconds." },
    { value: "bar", label: "Bottom bar", meta: "R$ 40 / week" },
    { value: "side", label: "Side panel", meta: "R$ 55 / week", disabledReason: "Sold out until May." },
  ];
  let chosen = $state<string[]>(["bar"]);
</script>

<CheckboxGroup aria-label="Formats" variant="cards" name="format" items={formats} bind:value={chosen} />
