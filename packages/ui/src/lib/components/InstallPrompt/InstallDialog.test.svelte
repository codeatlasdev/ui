<script lang="ts">
  import InstallDialog from './InstallDialog.svelte';

  let { open = $bindable(true), media = true }: { open?: boolean; media?: boolean } = $props();
</script>

<output data-testid="open">{open}</output>
{#if media}
  <InstallDialog bind:open env={{ platform: 'ios', browser: 'safari' }}>
    {#snippet media()}<img src="/install.gif" alt="Adding the app from the Share menu" width="320" height="240" />{/snippet}
  </InstallDialog>
{:else}
  <InstallDialog bind:open title="Get the app" env={{ platform: 'ios', browser: 'safari' }} />
{/if}
