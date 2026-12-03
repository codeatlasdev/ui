<script lang="ts">
  // Fields and buttons: how every control of the theme is drawn. Each control writes one key of
  // `ThemeOptions.components` (see `toThemeOptions`), so what is set here is what the code panel exports.
  import { Button, SegmentedControl, SliderField, Switch, TextField } from '@codeatlasdev/ui';
  import type { StudioState } from '../studio-state';
  import { SIZE_ERROR, TRACKING_ERROR, validGap, validTracking } from './controls-model';

  interface Props {
    theme: StudioState;
    patch: (p: Partial<StudioState>, key?: string) => void;
  }
  let { theme, patch }: Props = $props();

  // Draft text per field: an invalid entry stays in the box with an error and never reaches state.
  let tracking = $state('');
  let gap = $state('');
  let trackingError = $state('');
  let gapError = $state('');
  $effect(() => {
    tracking = theme.buttonTracking ?? '';
    trackingError = '';
  });
  $effect(() => {
    gap = theme.buttonGap ?? '';
    gapError = '';
  });

  function commitTracking(v: string) {
    if (!validTracking(v)) return (trackingError = TRACKING_ERROR);
    trackingError = '';
    patch({ buttonTracking: v || undefined }, 'buttonTracking');
  }
  function commitGap(v: string) {
    if (!validGap(v)) return (gapError = SIZE_ERROR);
    gapError = '';
    patch({ buttonGap: v || undefined }, 'buttonGap');
  }

  const looks = [
    { value: 'style', label: 'Style' },
    { value: 'outlined', label: 'Outlined' },
    { value: 'filled', label: 'Filled' },
    { value: 'underline', label: 'Underline' },
  ];
  const custom = $derived(
    theme.fieldVariant !== undefined ||
      theme.controlHeight !== undefined ||
      theme.fieldBorder !== undefined ||
      theme.fieldErrorRing !== undefined
  );
</script>

<div class="ts-stack">
  <section class="ts-group" aria-labelledby="ts-fields">
    <div class="ts-group__head">
      <h4 id="ts-fields" class="ts-label">Fields</h4>
      <Button
        size="sm"
        variant="ghost"
        tone="neutral"
        disabled={!custom}
        onclick={() =>
          patch({ fieldVariant: undefined, controlHeight: undefined, fieldBorder: undefined, fieldErrorRing: undefined })}
      >Reset</Button>
    </div>
    <div class="ts-field">
      <span class="ts-caption">Look of every field. Style keeps the one the surface style gives.</span>
      <SegmentedControl
        aria-label="Field look"
        fullWidth
        size="sm"
        items={looks}
        value={theme.fieldVariant ?? 'style'}
        onchange={(v) =>
          patch({ fieldVariant: v === 'style' ? undefined : (v as StudioState['fieldVariant']) }, 'fieldVariant')}
      />
    </div>
    <SliderField
      label="Control height"
      unit="px"
      min={28}
      max={48}
      step={2}
      description="Every field and button. 44 px or more is a touch target on its own."
      value={theme.controlHeight ?? 36}
      onchange={(v) => patch({ controlHeight: v === 36 ? undefined : v }, 'controlHeight')}
    />
    <SliderField
      label="Field border"
      unit="px"
      min={0}
      max={3}
      step={0.5}
      value={theme.fieldBorder ?? theme.borderWidth}
      onchange={(v) => patch({ fieldBorder: v === theme.borderWidth ? undefined : v }, 'fieldBorder')}
    />
    <Switch
      label="Ring around an invalid field"
      checked={theme.fieldErrorRing !== false}
      onchange={(on) => patch({ fieldErrorRing: on ? undefined : false })}
    />
  </section>

  <section class="ts-group" aria-labelledby="ts-buttons">
    <div class="ts-group__head">
      <h4 id="ts-buttons" class="ts-label">Buttons</h4>
      <Button
        size="sm"
        variant="ghost"
        tone="neutral"
        disabled={theme.buttonWeight === undefined && !theme.buttonTracking && !theme.buttonGap}
        onclick={() => patch({ buttonWeight: undefined, buttonTracking: undefined, buttonGap: undefined })}
      >Reset</Button>
    </div>
    <SliderField
      label="Button weight"
      min={400}
      max={700}
      step={100}
      value={theme.buttonWeight ?? 500}
      onchange={(v) => patch({ buttonWeight: v }, 'buttonWeight')}
    />
    <TextField
      label="Button tracking"
      size="sm"
      placeholder="0.01em"
      value={tracking}
      error={trackingError}
      spellcheck={false}
      oninput={(v) => (tracking = v)}
      onchange={commitTracking}
    />
    <TextField
      label="Space between icon and label"
      size="sm"
      placeholder="0.5rem"
      value={gap}
      error={gapError}
      spellcheck={false}
      oninput={(v) => (gap = v)}
      onchange={commitGap}
    />
  </section>
</div>

<style>
  .ts-stack {
    display: flex;
    flex-direction: column;
    gap: var(--ca-space-6);
    min-width: 0;
  }
  .ts-group {
    display: flex;
    flex-direction: column;
    gap: var(--ca-space-4);
    min-width: 0;
  }
  .ts-group + .ts-group {
    padding-block-start: var(--ca-space-5);
    border-block-start: var(--ca-border-width) solid var(--ca-outline-subtle);
  }
  .ts-group__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ca-space-2);
  }
  .ts-field {
    display: flex;
    flex-direction: column;
    gap: var(--ca-space-2);
    min-width: 0;
  }
  .ts-label {
    margin: 0;
    font-size: var(--ca-font-size-label);
    font-weight: var(--ca-font-weight-semibold);
    color: var(--ca-text-primary);
  }
  .ts-caption {
    font-size: var(--ca-font-size-caption);
    color: var(--ca-text-secondary);
  }
</style>
