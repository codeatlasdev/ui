<script lang="ts">
  import { Button, FloatingWindow, type FloatingRect, Text } from "@codeatlasdev/ui";

  let open = $state(false);
  let rect = $state<FloatingRect>();
  let mode = $state<"window" | "expanded" | "minimized">("window");
</script>

<Button variant="outlined" onclick={() => (open = !open)}>{open ? "Hide assistant" : "Open assistant"}</Button>

<FloatingWindow bind:open bind:rect bind:mode title="Assistant">
  <Text>Drag the header to move the window, or near an edge to dock it. Resize it from its edges and corners.</Text>
  <p class="hint"><Text>From the keyboard: Alt and the arrows move it, with Shift they resize it.</Text></p>
</FloatingWindow>

<style>
  .hint { margin: 0; color: var(--ca-text-secondary); }
</style>
