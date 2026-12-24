<script lang="ts">
  import { Button, Card, FloatingWindow, type FloatingRect, Text } from "@codeatlasdev/ui";

  let open = $state(false);
  const questions = ["Which orders are late?", "Draft a reminder for Marcus", "What did we sell this week?"];
  let rect = $state<FloatingRect>();
  let mode = $state<"window" | "expanded" | "minimized">("window");
</script>

<div class="help">
  <Card title="Shop assistant" headingLevel={3}>
    <ul>
      {#each questions as question (question)}<li>{question}</li>{/each}
    </ul>
    <Button variant="outlined" onclick={() => (open = !open)}>{open ? "Hide assistant" : "Open assistant"}</Button>
  </Card>
</div>

<FloatingWindow bind:open bind:rect bind:mode title="Assistant">
  <Text>Drag the header to move the window, or near an edge to dock it. Resize it from its edges and corners.</Text>
  <p class="hint"><Text>From the keyboard: Alt and the arrows move it, with Shift they resize it.</Text></p>
</FloatingWindow>

<style>
  .help { max-inline-size: 24rem; margin-inline: auto; }
  .hint { margin: 0; color: var(--ca-text-secondary); }
</style>
