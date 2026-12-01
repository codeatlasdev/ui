<script lang="ts">
  import Tabs from '../components/Tabs/Tabs.svelte';
  import TabsList from '../components/Tabs/TabsList.svelte';
  import TabsTrigger from '../components/Tabs/TabsTrigger.svelte';
  import TabsContent from '../components/Tabs/TabsContent.svelte';

  let { value = $bindable('a'), variant = 'pill' }: { value?: string; variant?: 'pill' | 'line' } = $props();
</script>

<Tabs bind:value {variant}>
  <TabsList>
    <TabsTrigger value="a">Account</TabsTrigger>
    <TabsTrigger value="b">A much longer tab</TabsTrigger>
  </TabsList>
  <TabsContent value="a">Account panel</TabsContent>
  <TabsContent value="b">Longer panel</TabsContent>
</Tabs>
