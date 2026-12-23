<script lang="ts">
  import ListGroup from './ListGroup.svelte';
  import ListItem from './ListItem.svelte';
  let { onopen, ondownload, loose = false }: { onopen?: () => void; ondownload?: () => void; loose?: boolean } = $props();
</script>

{#if loose}
  <ListItem title="Alone" />
{:else}
  <ListGroup label="Invoices">
    <ListItem title="Invoice 12" href="/invoices/12" current meta={['Card', null, 'May 2']} value="$40" tone="error">
      {#snippet actions()}<button type="button" onclick={ondownload}>Download</button>{/snippet}
    </ListItem>
    <ListItem title="Invoice 13" onclick={onopen} />
    <ListItem title="Loading" skeleton />
  </ListGroup>
{/if}
