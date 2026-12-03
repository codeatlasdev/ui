<script lang="ts">
  // Any brand colour through the theme engine: `generatePreset` is the function `defineTheme` and the Theme Studio
  // call at build time, here in the browser. Each tile measures its own pair with `contrastRatio` (WCAG 2), so the
  // number under a button is the contrast of that button, not a claim.
  import { SwatchGroup } from '@codeatlasdev/ui';
  import { contrastRatio, generatePreset, hexToOklch, presetVars } from '@codeatlasdev/ui/utils/palette-generator';

  // Colours a brand really uses and white text does not read on: a yellow, a lime, a cyan, a light pink, an orange.
  const PICKS = [
    { value: '#f5d90a', label: 'Yellow' },
    { value: '#9be15d', label: 'Lime' },
    { value: '#22d3ee', label: 'Cyan' },
    { value: '#f9a8d4', label: 'Pink' },
    { value: '#f97316', label: 'Orange' },
    { value: '#1d4ed8', label: 'Blue' },
  ];

  let hex = $state('#f5d90a');
  let typed = $state('#f5d90a');

  const tokens = $derived.by(() => {
    const { h, c, l } = hexToOklch(hex);
    return presetVars(generatePreset(h, c, l));
  });

  const tiles = $derived([
    { id: 'raw', title: 'As typed, white text', fill: hex, text: '#ffffff', surface: '#ffffff' },
    {
      id: 'light',
      title: 'Solved, light scheme',
      fill: tokens.light['--ca-brand-fill'],
      text: tokens.light['--ca-brand-contrast'],
      surface: '#faf9f6',
    },
    {
      id: 'dark',
      title: 'Solved, dark scheme',
      fill: tokens.dark['--ca-brand-fill'],
      text: tokens.dark['--ca-brand-contrast'],
      surface: '#161513',
    },
  ]);

  const ratio = (a: string, b: string) => contrastRatio(a, b) ?? 0;

  function onType(e: Event) {
    const v = (e.currentTarget as HTMLInputElement).value.trim();
    typed = v;
    if (/^#[0-9a-f]{6}$/i.test(v)) hex = v.toLowerCase();
  }
</script>

<div class="bc">
  <div class="bc__pick">
    <SwatchGroup
      aria-label="Brand colour"
      value={PICKS.some((p) => p.value === hex) ? hex : ''}
      items={PICKS.map((p) => ({ value: p.value, label: p.label, color: p.value }))}
      onchange={(v) => {
        hex = v;
        typed = v;
      }}
    />
    <label class="bc__hex">
      <span>Or any hex</span>
      <input value={typed} oninput={onType} maxlength="7" spellcheck="false" autocomplete="off" aria-invalid={!/^#[0-9a-f]{6}$/i.test(typed)} />
    </label>
  </div>

  <ul class="bc__tiles">
    {#each tiles as t (t.id)}
      {@const r = ratio(t.fill, t.text)}
      <li class="bc__tile" style="--bc-surface:{t.surface}" data-dark={t.id === 'dark' ? '' : undefined}>
        <span class="bc__btn" style="--bc-fill:{t.fill};--bc-text:{t.text}">Pay now</span>
        <span class="bc__title">{t.title}</span>
        <span class="bc__ratio" data-ok={r >= 4.5 ? '' : undefined}>
          {r.toFixed(2)}:1 <span class="bc__verdict">{r >= 4.5 ? 'passes AA' : 'fails AA'}</span>
        </span>
      </li>
    {/each}
  </ul>
</div>

<style>
  .bc {
    display: grid;
    gap: var(--ca-space-5);
    inline-size: 100%;
  }
  .bc__pick {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--ca-space-4);
  }
  .bc__hex {
    display: inline-flex;
    align-items: center;
    gap: var(--ca-space-2);
    color: var(--ca-text-secondary);
    font-size: var(--ca-font-size-body2);
  }
  .bc__hex input {
    inline-size: 7.5rem;
    min-block-size: var(--ca-touch-target);
    padding: 0 var(--ca-space-3);
    border: var(--ca-border-width) solid var(--ca-outline-control);
    border-radius: var(--ca-radius-sm);
    background: var(--ca-surface-base);
    color: var(--ca-text-primary);
    font-family: var(--ca-font-mono);
    font-size: max(16px, var(--ca-font-size-body2));
  }
  .bc__hex input[aria-invalid='true'] {
    border-color: var(--ca-semantic-error);
  }
  .bc__tiles {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
    gap: var(--ca-space-3);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .bc__tile {
    display: grid;
    justify-items: start;
    gap: var(--ca-space-2);
    padding: var(--ca-space-5) var(--ca-space-4) var(--ca-space-4);
    border: var(--ca-border-width) solid var(--ca-outline-subtle);
    border-radius: var(--ca-radius-md);
    background: var(--bc-surface);
    color: #1c1b19;
  }
  .bc__tile[data-dark] {
    color: #f2f0ea;
  }
  .bc__btn {
    display: inline-flex;
    align-items: center;
    min-block-size: 2.5rem;
    padding: 0 var(--ca-space-5);
    margin-block-end: var(--ca-space-2);
    border-radius: var(--ca-radius-sm);
    background: var(--bc-fill);
    color: var(--bc-text);
    font-weight: var(--ca-font-weight-semibold);
  }
  .bc__title {
    font-size: var(--ca-font-size-body2);
  }
  .bc__ratio {
    font-family: var(--ca-font-mono);
    font-size: var(--ca-font-size-body2);
    font-variant-numeric: tabular-nums;
    color: #b42318;
  }
  .bc__tile[data-dark] .bc__ratio {
    color: #ff9c8f;
  }
  .bc__ratio[data-ok] {
    color: #166534;
  }
  .bc__tile[data-dark] .bc__ratio[data-ok] {
    color: #86efac;
  }
  .bc__verdict {
    font-family: var(--ca-font-body, inherit);
  }
</style>
