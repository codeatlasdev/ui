<script lang="ts">
  import { Stepper } from "@codeatlasdev/ui";

  const stages = [{ label: "Sent" }, { label: "Review" }, { label: "Paid" }];
</script>

<div class="stack">
  <Stepper steps={stages} current={1} readonly variant="dots" />
  <Stepper steps={stages} current={1} readonly variant="dots" status="error" />
  <Stepper steps={stages} current={1} variant="bar" />
</div>

<style>
  .stack { display: grid; gap: var(--ca-space-4); }
</style>
