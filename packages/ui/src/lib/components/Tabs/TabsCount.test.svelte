<script lang="ts">
  import Tabs from "./Tabs.svelte";
  import TabsList from "./TabsList.svelte";
  import TabsTrigger from "./TabsTrigger.svelte";
</script>

<Tabs value="open">
  <TabsList aria-label="Status">
    <TabsTrigger value="open" count={1234}>Open</TabsTrigger>
    <TabsTrigger value="done" count={0}>Done</TabsTrigger>
    <TabsTrigger value="all">All</TabsTrigger>
  </TabsList>
</Tabs>
