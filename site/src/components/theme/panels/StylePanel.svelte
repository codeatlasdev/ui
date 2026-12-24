<script lang="ts">
  import { Accordion, AccordionItem, Select, SliderField } from '@codeatlasdev/ui';
  import { DESIGN_STYLES, type DesignStyleId, type SurfaceStyle } from '../engine';
  import Tiles from '../shell/Tiles.svelte';
  import type { StudioState } from '../studio-state';
  import { ELEVATIONS, opts, PAPERS, SURFACE_STYLES } from './controls-model';

  interface Props {
    theme: StudioState;
    patch: (p: Partial<StudioState>, key?: string) => void;
  }
  let { theme, patch }: Props = $props();

  const baseOptions = Object.values(DESIGN_STYLES).map((d) => ({ value: d.id, label: d.label }));
  const materials = SURFACE_STYLES.map((s) => ({ value: s.id, label: s.label }));
  const LOOK = [{ value: 'soft', label: 'Soft' }, { value: 'outlined', label: 'Outlined' }];
  const DEPTH = ELEVATIONS.map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) }));
</script>

<div class="ts-stack">
  <Tiles label="Material" items={materials} value={theme.surface} onchange={(v) => patch({ surface: v as SurfaceStyle })} min="5rem">
    {#snippet sample(m)}
      <!-- Its own scope: [data-style] redefines the --ca-mat-* tokens, so the library paints the mini card. -->
      <span class="ts-thumb" data-style={m.value} data-preset={theme.preset}><span class="ts-thumb__card" data-ca-blur="regular"></span></span>
    {/snippet}
  </Tiles>
  <Tiles label="Edges" items={LOOK} value={theme.look ?? 'outlined'} onchange={(v) => patch({ look: v === 'soft' ? 'soft' : undefined })} min="6rem">
    {#snippet sample(l)}<span class="ts-edge" data-edge={l.value}></span>{/snippet}
  </Tiles>
  <Tiles label="Depth" items={DEPTH} value={theme.elevation} onchange={(v) => patch({ elevation: v as StudioState['elevation'] })}>
    {#snippet sample(d)}<span class="ts-depth" data-depth={d.value}></span>{/snippet}
  </Tiles>

  <Accordion type="single">
    <AccordionItem value="fine" title="Design style and paper">
      <div class="ts-stack">
        <!-- A recipe draws its own edges, so choosing one starts without the soft look. -->
        <Select
          label="Design style"
          description="The recipe your edits sit on."
          options={baseOptions}
          value={theme.base}
          onchange={(v) => patch({ base: v as DesignStyleId, look: v === 'default' ? 'soft' : undefined })}
        />
        <Select label="Paper" options={opts(PAPERS)} value={theme.paper} onchange={(v) => patch({ paper: v as StudioState['paper'] })} />
        <SliderField label="Noise" min={0} max={0.12} step={0.01} value={theme.noise} onchange={(v) => patch({ noise: v }, 'noise')} />
      </div>
    </AccordionItem>
  </Accordion>
</div>

<style>
  .ts-thumb {
    display: grid;
    place-items: center;
    inline-size: 100%;
    block-size: 100%;
    background: linear-gradient(135deg, var(--ca-brand-main), var(--ca-surface-sunken));
  }
  .ts-thumb__card {
    inline-size: 60%;
    block-size: 55%;
    border-radius: var(--ca-radius-sm);
    background: var(--ca-mat-regular-fill, var(--ca-surface-raised));
    box-shadow: var(--ca-mat-edge, none), var(--ca-mat-regular-shadow, none);
  }
  .ts-edge,
  .ts-depth {
    inline-size: 60%;
    block-size: 55%;
    border-radius: var(--ca-radius-sm);
    background: var(--ca-surface-raised);
  }
  .ts-edge[data-edge='outlined'] { border: var(--ca-border-width) solid var(--ca-outline-strong); }
  .ts-depth[data-depth='soft'] { box-shadow: var(--ca-shadow-md); }
  .ts-depth[data-depth='hard'] { box-shadow: var(--ca-space-1) var(--ca-space-1) 0 var(--ca-text-primary); }
  .ts-depth[data-depth='glow'] { box-shadow: 0 0 var(--ca-space-3) var(--ca-brand-main); }
</style>
