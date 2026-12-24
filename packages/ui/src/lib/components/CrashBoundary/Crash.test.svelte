<script lang="ts">
  import CrashBoundary from "./CrashBoundary.svelte";

  let { broken, onerror }: { broken: () => boolean; onerror?: (error: unknown) => void } = $props();
</script>

{#snippet screen()}
  {#if broken()}{(() => { throw new Error("boom"); })()}{:else}<p>Fine</p>{/if}
{/snippet}

<p>Rail</p>
<CrashBoundary {onerror}>{@render screen()}</CrashBoundary>
