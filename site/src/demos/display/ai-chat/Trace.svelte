<script lang="ts">
  import { ToolTrace } from "@codeatlasdev/ui";

  const parts = [
    { name: "search_orders", state: "done" as const, durationMs: 800 },
    { name: "read_order", state: "done" as const, durationMs: 420, output: { total: 3 } },
    { name: "check_stock", state: "done" as const, durationMs: 1300 },
    { name: "draft_reply", state: "cancelled" as const },
  ];
  const names: Record<string, string> = {
    search_orders: "Search orders",
    read_order: "Read the order",
    check_stock: "Check stock",
    draft_reply: "Draft the reply",
  };
</script>

<div class="trace"><ToolTrace {parts} label={(part) => names[part.name]} open /></div>

<style>
  .trace { max-inline-size: 42rem; margin-inline: auto; --ca-font-size-body2: var(--ca-font-size-body1); }
</style>
