<script lang="ts">
  import { Button, CopyButton, PageShell, StatusChip, Tabs, TabsContent, TabsList, TabsTrigger } from "../index.js";

  const id = 'd1f21275';
  const name = 'Ana Souza, US visa';
  const onsend = () => {};
  const onarchive = () => {};

  let tab = $state("overview");
</script>

<PageShell title={name} layout="record">
  {#snippet status()}
    <StatusChip status="warning" label="Waiting for documents" />
    <CopyButton value={id} label={`ID ${id}`} size="sm" variant="ghost" tone="neutral" />
  {/snippet}
  {#snippet actions()}
    <Button size="sm" variant="outlined" onclick={onarchive}>Archive</Button>
    <Button size="sm" data-priority="primary" onclick={onsend}>Send checklist</Button>
  {/snippet}
  <Tabs bind:value={tab} variant="line" fill>
    <TabsList>
      <TabsTrigger value="overview">Overview</TabsTrigger>
      <TabsTrigger value="documents">Documents</TabsTrigger>
      <TabsTrigger value="history">History</TabsTrigger>
    </TabsList>
    <TabsContent value="overview"><p>Summary of the process.</p></TabsContent>
    <TabsContent value="documents"><p>Documents sent and missing.</p></TabsContent>
    <TabsContent value="history"><p>Every step, newest first.</p></TabsContent>
  </Tabs>
</PageShell>
