<script lang="ts">
  import { StepWizard, createStepForm } from "@codeatlasdev/ui/forms";

  const form = createStepForm({
    steps: [
      {
        id: "items",
        label: "What is in the order?",
        kind: "list",
        fields: (_, item) => [
          { id: "name", label: "Item" },
          ...(item.name ? [{ id: "color", label: "Colour", type: "custom" as const, optional: true }] : []),
        ],
        onadd: async (item) => {
          await new Promise((resolve) => setTimeout(resolve, 600));
          if (item.name === "none") throw new Error("That item is out of stock.");
          return { ...item, id: crypto.randomUUID() };
        },
      },
    ],
  });
</script>

<div class="frame">
  <StepWizard {form}>
    {#snippet fieldInput(_field, { value, set, attrs })}
      <button type="button" {...attrs} onclick={() => set("Red")}>{value || "Pick red"}</button>
    {/snippet}
    {#snippet draftExtra(item)}<small>{item.name ? `Adding ${item.name}` : "Type a name"}</small>{/snippet}
    {#snippet rowExtra(_item, index)}<small>Saved as line {index + 1}</small>{/snippet}
  </StepWizard>
</div>

<style>
  .frame { height: 34rem; --ca-step-wizard-height: 100%; }
</style>
