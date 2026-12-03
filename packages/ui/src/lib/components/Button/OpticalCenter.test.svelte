<script lang="ts">
  // The same text face with its ascent pushed up and its descent cut: a font whose baseline sits low in its
  // line box, as several display faces a theme can pick do. A centered line box then puts the caps low.
  import interUrl from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url';
  import Button from './Button.svelte';
  import Tabs from '../Tabs/Tabs.svelte';
  import TabsList from '../Tabs/TabsList.svelte';
  import TabsTrigger from '../Tabs/TabsTrigger.svelte';
  import TabsContent from '../Tabs/TabsContent.svelte';
  import SegmentedControl from '../ToggleGroup/SegmentedControl.svelte';
  import ToggleGroup from '../ToggleGroup/ToggleGroup.svelte';
  import Badge from '../Badge/Badge.svelte';
  import CodeTabs from '../Docs/CodeTabs.svelte';
  import CodeTab from '../Docs/CodeTab.svelte';

  const face = `@font-face{font-family:"Skewed";src:url(${interUrl}) format("woff2");font-weight:100 900;ascent-override:130%;descent-override:10%;line-gap-override:0%}`;
  let tab = $state('a');
  let seg = $state('week');
  let align = $state('left');
</script>

{@html `<style>${face}</style>`}
<div data-testid="skewed" class="optical">
  <Button variant="filled">Save changes</Button>
  <Button variant="outlined" size="sm">Cancel</Button>
  <Button variant="filled" size="lg">Advanced settings</Button>
  <Tabs bind:value={tab}>
    <TabsList>
      <TabsTrigger value="a">Overview</TabsTrigger>
      <TabsTrigger value="b">Advanced settings</TabsTrigger>
    </TabsList>
    <TabsContent value="a">One</TabsContent>
    <TabsContent value="b">Two</TabsContent>
  </Tabs>
  <SegmentedControl aria-label="Range" bind:value={seg} items={[{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} />
  <SegmentedControl aria-label="Discount" fullWidth sizing="equal" bind:value={seg} items={[{ value: 'week', label: 'Atendimento prioritário' }, { value: 'month', label: 'Sem desconto (só indicação)' }]} />
  <ToggleGroup type="single" aria-label="Align" bind:value={align} items={[{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }]} />
  <Badge tone="success">Active</Badge>
  <CodeTabs><CodeTab label="bun">bun add x</CodeTab><CodeTab label="npm">npm i x</CodeTab></CodeTabs>
</div>

<style>
  .optical {
    --ca-font-sans: "Skewed", system-ui, sans-serif;
    font-family: var(--ca-font-sans);
    display: grid;
    gap: var(--ca-space-4);
    justify-items: start;
    padding: var(--ca-space-4);
  }
</style>
