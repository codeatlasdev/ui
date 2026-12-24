<script lang="ts">
  import { Accordion, AccordionItem, Select, SliderField, Switch } from '@codeatlasdev/ui';
  import Tiles from '../shell/Tiles.svelte';
  import type { StudioState } from '../studio-state';
  import { EASINGS, opts } from './controls-model';

  interface Props {
    theme: StudioState;
    patch: (p: Partial<StudioState>, key?: string) => void;
  }
  let { theme, patch }: Props = $props();

  const SPEEDS = [
    { value: '0', label: 'Still' },
    { value: '0.6', label: 'Quick' },
    { value: '1', label: 'Standard' },
    { value: '1.5', label: 'Calm' },
  ];
</script>

<div class="ts-stack">
  <Tiles label="Speed" items={SPEEDS} value={String(theme.motionScale)} onchange={(v) => patch({ motionScale: Number(v) })}>
    {#snippet sample(s)}<span class="ts-track" style="--ts-speed:{s.value}"><span class="ts-dot"></span></span>{/snippet}
  </Tiles>
  <Accordion type="single">
    <AccordionItem value="fine" title="Fine tune">
      <div class="ts-stack">
        <SliderField label="Motion speed" unit="x" min={0} max={2} step={0.1} description="0 turns transitions off." value={theme.motionScale} onchange={(v) => patch({ motionScale: v }, 'motionScale')} />
        <Select label="Easing" options={opts(EASINGS)} value={theme.motionEasing} onchange={(v) => patch({ motionEasing: v as StudioState['motionEasing'] })} />
        <Switch label="No enter animation" checked={theme.motionEnter === 'none'} onchange={(on) => patch({ motionEnter: on ? 'none' : 'default' })} />
      </div>
    </AccordionItem>
  </Accordion>
</div>

<style>
  .ts-track { display: block; inline-size: 70%; }
  .ts-dot {
    display: block;
    inline-size: var(--ca-space-3);
    block-size: var(--ca-space-3);
    border-radius: var(--ca-radius-pill);
    background: var(--ca-brand-main);
  }
  /* Choosing a speed plays it once. */
  :global([aria-checked='true']) .ts-track { animation: ts-run calc(var(--ts-speed) * var(--ca-duration-slow)) var(--ca-ease-standard); }
  @keyframes ts-run {
    from { transform: translateX(-30%); opacity: 0; }
  }
  @media (prefers-reduced-motion: reduce) {
    :global([aria-checked='true']) .ts-track { animation: none; }
  }
</style>
