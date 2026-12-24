<script lang="ts">
  import { Accordion, AccordionItem, SliderField, Select } from '@codeatlasdev/ui';
  import { untrack } from 'svelte';
  import Tiles from '../shell/Tiles.svelte';
  import type { StudioState } from '../studio-state';
  import { opts, RADII } from './controls-model';
  import InputsPanel from './InputsPanel.svelte';

  interface Props {
    theme: StudioState;
    patch: (p: Partial<StudioState>, key?: string) => void;
    /** "Fields and buttons" was opened: the preview shows the screen that has them all. */
    onfields?: () => void;
  }
  let { theme, patch, onfields }: Props = $props();

  let group = $state('');
  $effect(() => {
    if (group === 'inputs') untrack(() => onfields?.());
  });

  const CORNERS = [
    { value: 'square', label: 'Square', radius: 0, control: 'xs' },
    { value: 'slight', label: 'Slight', radius: 0.4, control: 'sm' },
    { value: 'soft', label: 'Soft', radius: 0.8, control: 'md' },
    { value: 'round', label: 'Round', radius: 1.4, control: 'xl' },
    { value: 'pill', label: 'Pill', radius: 1.8, control: 'pill' },
  ] as const;
  const corner = $derived(
    CORNERS.find((c) => c.radius === theme.radius && c.control === theme.controlRadius)?.value ?? '',
  );
  function pickCorner(value: string) {
    const c = CORNERS.find((x) => x.value === value);
    if (c) patch({ radius: c.radius, controlRadius: c.control });
  }

  const SPACING = [
    { value: 'compact', label: 'Compact', gap: 'var(--ca-space-0-5)' },
    { value: 'comfortable', label: 'Comfortable', gap: 'var(--ca-space-1-5)' },
    { value: 'airy', label: 'Airy', gap: 'var(--ca-space-3)' },
  ];
</script>

<div class="ts-stack">
  <Tiles label="Corners" items={CORNERS} value={corner} onchange={pickCorner} min="3.5rem">
    {#snippet sample(c)}<span class="ts-corner" style="--ts-r:{c.radius}"></span>{/snippet}
  </Tiles>
  <Tiles label="Spacing" items={SPACING} value={String(theme.density)} onchange={(v) => patch({ density: v as StudioState['density'] })} min="6rem">
    {#snippet sample(d)}
      <span class="ts-rows" style="--ts-gap:{d.gap}"><span></span><span></span><span></span></span>
    {/snippet}
  </Tiles>

  <Accordion type="single" bind:value={group}>
    <AccordionItem value="fine" title="Fine tune">
      <div class="ts-stack">
        <SliderField label="Corner radius" unit="x" min={0} max={2} step={0.05} value={theme.radius} onchange={(v) => patch({ radius: v }, 'radius')} />
        <Select
          label="Control radius"
          description="Buttons, fields and chips."
          options={opts(RADII)}
          value={theme.controlRadius}
          onchange={(v) => patch({ controlRadius: v as StudioState['controlRadius'] })}
        />
        <SliderField label="Border width" unit="px" min={0} max={4} step={0.5} value={theme.borderWidth} onchange={(v) => patch({ borderWidth: v }, 'borderWidth')} />
        <SliderField label="Strong border width" unit="px" min={0} max={6} step={0.5} value={theme.borderStrong} onchange={(v) => patch({ borderStrong: v }, 'borderStrong')} />
        <SliderField label="Icon stroke" min={0.75} max={2.5} step={0.25} value={theme.iconStroke} onchange={(v) => patch({ iconStroke: v }, 'iconStroke')} />
      </div>
    </AccordionItem>
    <AccordionItem value="inputs" title="Fields and buttons">
      <InputsPanel {theme} {patch} />
    </AccordionItem>
  </Accordion>
</div>

<style>
  /* A corner, seen close: the same multiplier the theme applies to its radii. */
  .ts-corner {
    --ts-corner-size: var(--ca-space-8);
    inline-size: var(--ts-corner-size);
    block-size: var(--ts-corner-size);
    border-start-start-radius: calc(var(--ts-r) * var(--ca-space-3));
    border-block-start: var(--ca-border-width-focus) solid var(--ca-brand-main);
    border-inline-start: var(--ca-border-width-focus) solid var(--ca-brand-main);
  }
  .ts-rows { display: grid; gap: var(--ts-gap); inline-size: 60%; }
  .ts-rows span { block-size: var(--ca-space-1-5); border-radius: var(--ca-radius-pill); background: var(--ca-text-secondary); }
</style>
