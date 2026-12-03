<script lang="ts">
  import { Button, SegmentedControl, Tabs, TabsList, TabsTrigger } from '@codeatlasdev/ui';

  // Faces that ship with the operating system, each with its baseline at a different height in its line box.
  const FACES = [
    { value: 'sans', label: 'Sans', stack: 'system-ui, sans-serif' },
    { value: 'serif', label: 'Serif', stack: 'Georgia, "Times New Roman", serif' },
    { value: 'mono', label: 'Mono', stack: 'ui-monospace, Menlo, monospace' },
    { value: 'round', label: 'Rounded', stack: 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif' },
  ];
  let face = $state('serif');
  let tab = $state('a');
  const stack = $derived(FACES.find((f) => f.value === face)?.stack ?? '');
</script>

<div class="oc">
  <SegmentedControl aria-label="Font" size="sm" bind:value={face} items={FACES.map(({ value, label }) => ({ value, label }))} />
  <div class="oc__row" style="--oc-font:{stack}">
    <Button variant="filled">Save changes</Button>
    <Button variant="outlined" size="sm">Cancel</Button>
    <Tabs bind:value={tab}>
      <TabsList>
        <TabsTrigger value="a">Overview</TabsTrigger>
        <TabsTrigger value="b">Settings</TabsTrigger>
      </TabsList>
    </Tabs>
  </div>
</div>

<style>
  .oc { display: grid; gap: var(--ca-space-5); justify-items: center; }
  .oc__row {
    --ca-font-sans: var(--oc-font);
    font-family: var(--oc-font);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: var(--ca-space-4);
  }
</style>
