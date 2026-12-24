<script lang="ts">
  // Above the preview: which screen it shows and the way home. A wide screen adds widths and compare.
  import { Button, SegmentedControl, Select, Switch } from '@codeatlasdev/ui';
  import { Download } from '@lucide/svelte';
  import { type ScreenId, SCREENS } from '../preview/screens';

  interface Props {
    screen: ScreenId;
    width: '390' | '768' | '1280' | 'fit';
    compare: boolean;
    ontake: () => void;
  }
  let { screen = $bindable(), width = $bindable(), compare = $bindable(), ontake }: Props = $props();

  const screens = SCREENS.map((s) => ({ value: s.id, label: s.label }));
  const widths = [{ value: '390', label: '390' }, { value: '768', label: '768' }, { value: '1280', label: '1280' }, { value: 'fit', label: 'Fit' }];
</script>

<div class="ts-bar">
  <div class="ts-bar__select">
    <Select variant="filled" aria-label="Preview screen" options={screens} bind:value={screen} />
  </div>
  <div class="ts-bar__wide">
    <SegmentedControl aria-label="Preview screen" items={screens} bind:value={screen} />
    <SegmentedControl aria-label="Preview width in pixels" size="sm" items={widths} bind:value={width} />
    <Switch bind:checked={compare} label="Light and dark" />
  </div>
  <span class="ts-bar__take">
    <Button variant="outlined" tone="neutral" aria-haspopup="dialog" onclick={ontake}>
      {#snippet leading()}<Download size={16} />{/snippet}
      Get theme
    </Button>
  </span>
</div>

<style>
  .ts-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--ca-space-2);
    padding: var(--ca-space-2) var(--ca-space-3);
  }
  .ts-bar__select { inline-size: 10rem; }
  .ts-bar__wide { display: none; }
  @media (min-width: 900px) {
    .ts-bar__select { display: none; }
    .ts-bar__wide { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ca-space-2) var(--ca-space-4); min-width: 0; }
    .ts-bar__take { margin-inline-start: auto; }
  }
</style>
