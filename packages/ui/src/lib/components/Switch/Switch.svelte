<script lang="ts">
  import '../native-control.css';
  import { onDestroy, untrack } from 'svelte';
  import { Autosave, type OnSave } from '../Autosave/autosave.svelte.js';
  import AutosaveStatus from '../Autosave/AutosaveStatus.svelte';
  import { cueFor, soundBus, type SoundProp } from '../../utils/sound-bus.js';
  import type { HTMLInputAttributes } from 'svelte/elements';

  /**
   * Like `Checkbox`, other attributes (`data-testid`, `id`, `title`, `aria-describedby`, `onclick`) go to
   * the native `<input role="switch">`; `class` goes to the wrapper. An `id` replaces the generated one
   * and the visible label follows it.
   */
  interface Props extends Omit<HTMLInputAttributes, 'checked' | 'class' | 'children' | 'onchange' | 'type' | 'value' | 'group' | 'size' | 'role' | 'aria-checked' | 'aria-label' | 'aria-labelledby'> {
    checked?: boolean;
    disabled?: boolean;
    label?: string;
    /** Keeps `label` for assistive tech only (`.ca-sr-only`), for a field in a toolbar, table or grid that already shows its name. */
    hideLabel?: boolean;
    /** Native `name`, so the switch is part of `FormData` on a plain form submit (value `on` when checked). */
    name?: string;
    /** `md` is today's 44 x 24 track; `sm` the compact 32 x 20 one for a dense row. Geometry comes from the `--ca-switch-*` tokens (`components.switch`). */
    size?: 'sm' | 'md';
    /** A line under the label, read with the switch. The row then fills the width, the switch at its end. */
    description?: string;
    /** Accessible name when no visible `label` is rendered. */
    'aria-label'?: string;
    'aria-labelledby'?: string;
    class?: string;
    onchange?: (checked: boolean) => void;
    /** Autosave (#1211): saves each change, shows "Saving…", "Saved" or an error with "Try again" beside the switch, and keeps the position when the save fails. Resolve `false` (or throw) to refuse it, or `"cancel"` when the person declined: the saved position comes back, with no error. */
    onsave?: OnSave<boolean>;
    /** Plays `toggle-on` / `toggle-off` on a user change (a cue name plays that cue both ways) when `@codeatlasdev/ui/sound` is on. */
    sound?: SoundProp;
  }

  let {
    checked = $bindable(false),
    disabled = false,
    label,
    hideLabel = false,
    name,
    size = 'md',
    description,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledby,
    class: className = '',
    onchange,
    onsave,
    sound,
    id,
    ...rest
  }: Props = $props();

  const generatedId = $props.id();
  const switchId = $derived(id ?? generatedId);
  const auto = new Autosave<boolean>(untrack(() => checked), () => onsave, (v) => (checked = v));
  onDestroy(() => auto.destroy());
  // A value set from outside while no save is pending (data that loaded, a reset) is the new saved value.
  $effect(() => {
    const v = checked;
    untrack(() => { if (auto.state !== 'saving') auto.saved = v; });
  });
</script>

<div class={['ca-switch-wrapper', { 'ca-switch-wrapper--described': description }, className]} data-autosave={onsave ? auto.state : undefined}>
  <!-- Native checkbox with role="switch" is the control (keyboard, form, label association);
       the track and thumb around it only paint. -->
  <span class="ca-switch" data-ca-ring data-size={size === 'sm' ? 'sm' : undefined} data-state={checked ? 'checked' : 'unchecked'} data-disabled={disabled ? '' : undefined}>
    <input
      {...rest}
      id={switchId}
      {name}
      type="checkbox"
      role="switch"
      class="ca-switch__input ca-x-native-control"
      {checked}
      {disabled}
      aria-checked={checked}
      aria-label={label ? undefined : ariaLabel}
      aria-labelledby={label ? undefined : ariaLabelledby}
      aria-describedby={[rest['aria-describedby'], description && `${switchId}-desc`, onsave && `${switchId}-save`].filter(Boolean).join(' ') || undefined}
      onchange={(e) => {
        checked = e.currentTarget.checked;
        const cue = cueFor(sound, checked ? 'toggle-on' : 'toggle-off');
        if (cue) soundBus.emit(cue);
        if (onsave) void auto.save(checked);
        onchange?.(checked);
      }}
      onkeydown={(e) => {
        rest.onkeydown?.(e);
        // APG switch: Space (native) and Enter both toggle.
        if (e.key === 'Enter') {
          e.preventDefault();
          e.currentTarget.click();
        }
      }}
    />
    <span class="ca-switch__thumb" aria-hidden="true"></span>
  </span>
  {#snippet labelPart()}
  {#if label}
    <label for={switchId} class={['ca-switch__label', { 'ca-switch__label--disabled': disabled, 'ca-sr-only': hideLabel }]}>
      {label}
    </label>
  {/if}
  {/snippet}
  {#if description}
    <span class="ca-switch__text">
      {@render labelPart()}
      <span id="{switchId}-desc" class="ca-switch__description">{description}</span>
    </span>
  {:else}
    {@render labelPart()}
  {/if}
  {#if onsave}
    <AutosaveStatus id="{switchId}-save" state={auto.state} onretry={() => void auto.save(checked, true)} />
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-switch-wrapper {
      display: inline-flex;
      align-items: center;
      gap: var(--ca-space-2-5);
    }

    :global(.ca-switch) {
      /* Geometry comes from --ca-switch-* tokens (theme: components.switch). The thumb sits in the
         content box (inside border and padding) and travels the free width, so it is flush at both
         ends for any size. */
      --_track-w: var(--ca-switch-track-width, calc(var(--ca-space-10) + var(--ca-space-1)));
      --_track-h: var(--ca-switch-track-height, var(--ca-space-6));
      --_pad: var(--ca-switch-padding, var(--ca-space-0-5));
      --_bw: var(--ca-switch-border-width, 0px);
      --_thumb: var(--ca-switch-thumb-size, calc(var(--_track-h) - 2 * (var(--_pad) + var(--_bw))));
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      width: var(--_track-w);
      height: var(--_track-h);
      border-radius: var(--ca-radius-pill);
      background: var(--ca-outline-default);
      border: var(--_bw) solid var(--ca-switch-border-color, transparent);
      cursor: pointer;
      padding: var(--_pad);
      flex-shrink: 0;
      transition: background var(--ca-paint-fast) var(--ca-ease-standard);
      position: relative;
    }

    /* Compact step: its own tokens, defaults 32 x 20, 2px padding, 1px border, 14px thumb. */
    :global(.ca-switch[data-size='sm']) {
      --_track-w: var(--ca-switch-sm-track-width, var(--ca-space-8));
      --_track-h: var(--ca-switch-sm-track-height, var(--ca-space-5));
      --_pad: var(--ca-switch-sm-padding, var(--ca-space-0-5));
      --_bw: var(--ca-switch-border-width, 1px);
      --_thumb: var(--ca-switch-sm-thumb-size, calc(var(--_track-h) - 2 * (var(--_pad) + var(--_bw))));
    }

    :global(.ca-switch[data-state='checked']) {
      background: var(--ca-switch-on-bg, var(--ca-state-indicator));
    }

    /* Disabled from tokens, not opacity: track and thumb keep a defined contrast. */
    :global(.ca-switch[data-disabled]) {
      cursor: not-allowed;
      background: var(--ca-action-disabled-bg);
      box-shadow: inset 0 0 0 var(--ca-border-width) var(--ca-outline-default);
    }
    :global(.ca-switch[data-disabled][data-state='checked']) {
      background: var(--ca-text-disabled);
      box-shadow: none;
    }

    :global(.ca-switch__input) {
    	cursor: inherit;
    }

    :global(.ca-switch__thumb) {
      display: block;
      width: var(--_thumb);
      height: var(--_thumb);
      border-radius: 50%;
      background: var(--ca-switch-thumb-bg, oklch(1 0 0));
      box-shadow: var(--ca-switch-thumb-shadow, var(--ca-shadow-sm));
      transition: transform var(--ca-duration-fast) var(--ca-ease-spring);
      transform: translateX(0);
      flex-shrink: 0;
      pointer-events: none;
    }

    :global(.ca-switch[data-state='checked'] .ca-switch__thumb) {
      transform: translateX(calc(var(--_track-w) - var(--_thumb) - 2 * (var(--_pad) + var(--_bw))));
    }

    .ca-switch__label {
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-primary);
      cursor: pointer;
      user-select: none;
    }

    .ca-switch__label--disabled {
      color: var(--ca-text-disabled);
      cursor: not-allowed;
    }

    /* With a description it is a form row: text first, the switch at the end. */
    .ca-switch-wrapper--described {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      justify-content: space-between;
      gap: var(--ca-space-4);
    }
    .ca-switch-wrapper--described :global(.ca-switch) { order: 1; }
    /* The save state takes a line of its own, under the text and the switch. */
    .ca-switch-wrapper--described :global(.ca-autosave) { order: 2; flex-basis: 100%; }
    .ca-switch__text {
      display: flex;
      flex: 1;
      min-width: 0;
      flex-direction: column;
      gap: var(--ca-space-0-5);
    }
    .ca-switch__description {
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
    }
}
</style>
