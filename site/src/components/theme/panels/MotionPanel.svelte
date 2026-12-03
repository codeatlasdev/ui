<script lang="ts">
  import { Select, SliderField, Switch } from '@codeatlasdev/ui';
  import type { StudioState } from '../studio-state';
  import { EASINGS, opts } from './controls-model';

  interface Props {
    theme: StudioState;
    patch: (p: Partial<StudioState>, key?: string) => void;
  }
  let { theme, patch }: Props = $props();
</script>

<div class="ts-stack">
  <SliderField
    label="Motion speed"
    unit="x"
    min={0}
    max={2}
    step={0.1}
    description="0 turns transitions off."
    value={theme.motionScale}
    onchange={(v) => patch({ motionScale: v }, 'motionScale')}
  />
  <Select
    label="Easing"
    options={opts(EASINGS)}
    value={theme.motionEasing}
    onchange={(v) => patch({ motionEasing: v as StudioState['motionEasing'] })}
  />
  <Switch
    label="No enter animation"
    checked={theme.motionEnter === 'none'}
    onchange={(on) => patch({ motionEnter: on ? 'none' : 'default' })}
  />
</div>

<style>
  .ts-stack {
    display: flex;
    flex-direction: column;
    gap: var(--ca-space-4);
    min-width: 0;
  }
</style>
