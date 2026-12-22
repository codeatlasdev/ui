<script lang="ts">
  import { RadioGroup } from '@codeatlasdev/ui';

  let theme = $state('dune');

  const themes = [
    { value: 'dune', label: 'Dune', paper: 'oklch(0.93 0.04 75)', ink: 'oklch(0.36 0.07 50)', accent: 'oklch(0.66 0.17 45)' },
    { value: 'lagoon', label: 'Lagoon', paper: 'oklch(0.32 0.06 215)', ink: 'oklch(0.94 0.03 200)', accent: 'oklch(0.8 0.13 180)' },
    { value: 'plum', label: 'Plum', paper: 'oklch(0.29 0.09 330)', ink: 'oklch(0.94 0.03 340)', accent: 'oklch(0.76 0.17 350)' },
    { value: 'meadow', label: 'Meadow', paper: 'oklch(0.95 0.04 140)', ink: 'oklch(0.35 0.08 150)', accent: 'oklch(0.63 0.16 145)' },
    { value: 'ink', label: 'Ink', paper: 'oklch(0.2 0.01 270)', ink: 'oklch(0.95 0 0)', accent: 'oklch(0.85 0.17 95)' },
  ];
</script>

<div class="picker">
  <RadioGroup variant="cards" aria-label="Page theme" items={themes} columns="6rem" bind:value={theme}>
    {#snippet item({ item: t })}
      <span class="tile" style="--paper:{t.paper}; --ink:{t.ink}; --accent:{t.accent}">
        <span class="face"></span>
        <span class="line"></span>
        <span class="link"></span>
        <span class="name">{t.label}</span>
      </span>
    {/snippet}
  </RadioGroup>
</div>

<style>
  .picker { inline-size: 100%; }
  .tile {
    display: grid;
    justify-items: center;
    align-content: center;
    gap: var(--ca-space-2);
    aspect-ratio: 4 / 5;
    padding: var(--ca-space-2);
    border-radius: var(--ca-radius-sm);
    background: var(--paper);
    color: var(--ink);
  }
  .face { inline-size: var(--ca-space-6); aspect-ratio: 1; border-radius: 50%; background: var(--accent); }
  .line { inline-size: 50%; block-size: var(--ca-space-1); border-radius: var(--ca-radius-pill); background: currentColor; }
  .link { inline-size: 80%; block-size: var(--ca-space-3); border-radius: var(--ca-radius-pill); background: var(--accent); }
  .name { font-size: var(--ca-font-size-caption); font-weight: var(--ca-font-weight-semibold); }
</style>
