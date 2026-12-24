<script lang="ts">
  import { Accordion, AccordionItem, ColorField, colorScheme, SegmentedControl, SwatchGroup, Switch } from '@codeatlasdev/ui';
  import type { SwatchItem } from '@codeatlasdev/ui';
  import { THEME_PRESETS } from '../engine';
  import { STUDIO_PRESET, type StudioState } from '../studio-state';
  import ContrastNotes from './ContrastNotes.svelte';
  import SurfacesPanel from './SurfacesPanel.svelte';

  interface Props {
    theme: StudioState;
    patch: (p: Partial<StudioState>, key?: string) => void;
  }
  let { theme, patch }: Props = $props();

  /** Brand colours that keep a readable button label; the first is the studio's own blue. */
  const BRANDS: [string, string][] = [
    ['#2b5fd9', 'Blue'], ['#4b4bd6', 'Indigo'], ['#7a4de0', 'Violet'], ['#c92fa8', 'Magenta'],
    ['#d63a5c', 'Raspberry'], ['#c4471d', 'Brick'], ['#b86e00', 'Ochre'], ['#2f8f4e', 'Green'],
    ['#0f8a85', 'Teal'], ['#1479b8', 'Sea'], ['#475569', 'Slate'], ['#1f1f24', 'Ink'],
  ];
  const brands: SwatchItem[] = BRANDS.map(([value, label]) => ({ value, label, color: value }));
  const presets: SwatchItem[] = THEME_PRESETS.map((p) => ({ value: p.id, label: p.label }));
  const separate = $derived(theme.brandDark !== undefined);
  const use = (brand: string, key?: string) => patch({ preset: STUDIO_PRESET, brand }, key);
</script>

<div class="ts-stack">
  <SwatchGroup
    aria-label="Brand colour"
    items={brands}
    value={theme.preset === STUDIO_PRESET ? theme.brand : ''}
    onchange={(v) => use(v)}
  />
  <ColorField
    label="Your own colour"
    variant="filled"
    value={theme.brand}
    against="#ffffff"
    role="fill"
    minRatio={3}
    onchange={(v) => use(v, 'brand')}
  />
  <ContrastNotes {theme} scheme={colorScheme.isDark ? 'dark' : 'light'} />

  <Accordion type="single">
    <AccordionItem value="more" title="More colour options">
      <div class="ts-stack">
        <Switch
          label="A different colour in dark mode"
          checked={separate}
          onchange={(on) => patch({ brandDark: on ? theme.brand : undefined })}
        />
        {#if separate}
          <ColorField
            label="Dark brand colour"
            variant="filled"
            value={theme.brandDark ?? theme.brand}
            against="#0b0b0f"
            role="fill"
            minRatio={3}
            onchange={(v) => patch({ brandDark: v }, 'brandDark')}
          />
        {/if}
        <div class="ts-field">
          <span class="ts-label">Library presets</span>
          <SwatchGroup aria-label="Library presets" items={presets} value={theme.preset} onchange={(v) => patch({ preset: v })} />
        </div>
        <div class="ts-field">
          <span class="ts-label">The app opens in</span>
          <SegmentedControl
            aria-label="The app opens in"
            fullWidth
            items={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' }]}
            value={theme.scheme}
            onchange={(v) => patch({ scheme: v as StudioState['scheme'] })}
          />
        </div>
      </div>
    </AccordionItem>
    <AccordionItem value="roles" title="Every colour by hand">
      <SurfacesPanel {theme} {patch} />
    </AccordionItem>
  </Accordion>
</div>
