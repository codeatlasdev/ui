<script lang="ts">
  import { Accordion, AccordionItem, Select, SliderField, Switch, TextField } from '@codeatlasdev/ui';
  import { byRole, familyOf, FONTS, loadFont, PAIRS, stackOf, type FontRole } from '../fonts';
  import type { StudioState } from '../studio-state';
  import Tiles from '../shell/Tiles.svelte';
  import TypeRoles from './TypeRoles.svelte';
  import { TRACKING_ERROR, validTracking } from './controls-model';

  interface Props {
    theme: StudioState;
    patch: (p: Partial<StudioState>, key?: string) => void;
  }
  let { theme, patch }: Props = $props();

  const ROLES: { role: FontRole; label: string }[] = [
    { role: 'body', label: 'Body font' },
    { role: 'display', label: 'Display font' },
    { role: 'mono', label: 'Mono font' },
  ];

  /** Options for one role; a hand-typed stack gets an extra "Custom" entry. */
  function optionsFor(role: FontRole) {
    const list = byRole(role).map((f) => ({ value: f.id, label: `${f.family} (${f.feel})` }));
    const custom = theme.fonts[role] && !familyOf(theme.fonts[role]) ? [{ value: '__custom', label: 'Custom' }] : [];
    return [{ value: '', label: 'Default' }, ...custom, ...list];
  }
  const current = (role: FontRole) => {
    const stack = theme.fonts[role];
    if (!stack) return '';
    return familyOf(stack)?.id ?? '__custom';
  };

  function pick(role: FontRole, id: string) {
    if (id === '__custom') return;
    const family = FONTS.find((f) => f.id === id) ?? null;
    void loadFont(family);
    patch({ fonts: { ...theme.fonts, [role]: family ? stackOf(family) : undefined } });
  }

  function applyPair(id: string) {
    const pair = PAIRS.find((p) => p.id === id);
    if (!pair) return;
    const get = (fid?: string) => FONTS.find((f) => f.id === fid) ?? null;
    const body = get(pair.body);
    const display = get(pair.display);
    const mono = get(pair.mono);
    for (const f of [body, display, mono]) void loadFont(f);
    patch({
      fonts: {
        body: body ? stackOf(body) : undefined,
        display: display ? stackOf(display) : undefined,
        mono: mono ? stackOf(mono) : undefined,
      },
    });
  }
  const stackFor = (id?: string) => {
    const family = FONTS.find((x) => x.id === id);
    return family ? stackOf(family) : undefined;
  };
  const pairs = PAIRS.map((p) => ({ value: p.id, label: p.label }));
  const activePair = $derived(
    PAIRS.find((p) =>
      theme.fonts.body === stackFor(p.body) && theme.fonts.display === stackFor(p.display) && theme.fonts.mono === stackFor(p.mono),
    )?.id ?? '',
  );
  const pairStacks = (id: string) => {
    const p = PAIRS.find((x) => x.id === id);
    return { body: stackFor(p?.body), display: stackFor(p?.display ?? p?.body) };
  };
  // The samples are drawn in their own faces, so the panel loads them.
  $effect(() => {
    for (const p of PAIRS)
      for (const id of [p.body, p.display]) void loadFont(FONTS.find((f) => f.id === id) ?? null);
  });

  let tracking = $state('');
  let trackingError = $state('');
  $effect(() => {
    tracking = theme.headingTracking;
    trackingError = '';
  });
  function commitTracking(v: string) {
    if (!validTracking(v)) return (trackingError = TRACKING_ERROR);
    trackingError = '';
    patch({ headingTracking: v }, 'headingTracking');
  }
</script>

<div class="ts-stack">
  <Tiles label="Font pairs" items={pairs} value={activePair} onchange={applyPair} min="5.5rem">
    {#snippet sample(p)}
      {@const stacks = pairStacks(p.value)}
      <span class="ts-ag"><span style="--ts-font:{stacks.display}">Ag</span><span class="ts-ag__body" style="--ts-font:{stacks.body}">abc 123</span></span>
    {/snippet}
  </Tiles>
  <SliderField label="Text size" unit="x" min={0.8} max={1.3} step={0.01} value={theme.fontScale} onchange={(v) => patch({ fontScale: v }, 'fontScale')} />

  <Accordion type="single">
    <AccordionItem value="fonts" title="Choose each font">
      <div class="ts-stack">
        {#each ROLES as r (r.role)}
          <Select label={r.label} options={optionsFor(r.role)} value={current(r.role)} onchange={(id) => pick(r.role, id)} />
        {/each}
      </div>
    </AccordionItem>
    <AccordionItem value="fine" title="Headings and lines">
      <div class="ts-stack">
        <SliderField label="Line height" min={1.2} max={2} step={0.05} value={theme.lineHeight} onchange={(v) => patch({ lineHeight: v }, 'lineHeight')} />
        <SliderField label="Heading weight" min={300} max={900} step={100} value={theme.headingWeight} onchange={(v) => patch({ headingWeight: v }, 'headingWeight')} />
        <TextField
          label="Heading tracking"
          placeholder="-0.02em"
          value={tracking}
          error={trackingError}
          spellcheck={false}
          oninput={(v) => (tracking = v)}
          onchange={commitTracking}
        />
        <Switch label="Uppercase headings" checked={theme.headingCase === 'uppercase'} onchange={(on) => patch({ headingCase: on ? 'uppercase' : 'none' })} />
        <Switch label="Uppercase labels" checked={theme.labelCase === 'uppercase'} onchange={(on) => patch({ labelCase: on ? 'uppercase' : 'none' })} />
      </div>
    </AccordionItem>
    <AccordionItem value="roles" title="Every text size">
      <TypeRoles {theme} {patch} />
    </AccordionItem>
  </Accordion>
</div>

<style>
  .ts-ag { display: grid; justify-items: center; line-height: 1.1; }
  .ts-ag span { font-family: var(--ts-font, var(--ca-font-sans)); font-size: var(--ca-font-size-h5); font-weight: var(--ca-font-weight-semibold); }
  .ts-ag .ts-ag__body { font-size: var(--ca-font-size-caption); font-weight: var(--ca-font-weight-regular); color: var(--ca-text-secondary); }
</style>
