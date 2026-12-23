<script lang="ts">
  import { Select, ToggleGroup } from "@codeatlasdev/ui";

  const colours = [
    { value: "r", label: "Red", color: "#d33" },
    { value: "g", label: "Green", color: "#293" },
  ];
</script>

<Select label="Stage colour" options={colours} value="r" />
<ToggleGroup aria-label="Tag colour" items={colours} value="g" />
