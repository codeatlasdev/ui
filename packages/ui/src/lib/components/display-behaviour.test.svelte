<script lang="ts">
  import Tabs from './Tabs/Tabs.svelte';
  import TabsContent from './Tabs/TabsContent.svelte';
  import TabsList from './Tabs/TabsList.svelte';
  import TabsTrigger from './Tabs/TabsTrigger.svelte';
  import Tooltip from './Tooltip/Tooltip.svelte';
  let value = $state('a');
</script>

<Tabs bind:value orientation={{ base: 'vertical', sm: 'vertical' }}>
  <TabsList aria-label="Sections"><TabsTrigger value="a">General</TabsTrigger><TabsTrigger value="b">Network</TabsTrigger></TabsList>
  <TabsContent value="a">one</TabsContent>
  <TabsContent value="b">two</TabsContent>
</Tabs>
<Tooltip>
  {#snippet content()}<strong>Sync now</strong><br />Last run{/snippet}
  {#snippet triggerChild(props)}<button {...props}>Sync</button>{/snippet}
</Tooltip>
