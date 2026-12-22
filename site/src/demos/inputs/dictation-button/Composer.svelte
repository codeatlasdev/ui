<script lang="ts">
  import { DictationButton, MessageComposer } from "@codeatlasdev/ui";

  let value = $state("");
</script>

<MessageComposer bind:value onsend={() => {}}>
  {#snippet trailing()}<DictationButton bind:value lang="en-US" />{/snippet}
</MessageComposer>
