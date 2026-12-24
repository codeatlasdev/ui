<script lang="ts">
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import type { IconSource } from '../types.js';
  import IconSlot from '../components/IconSlot.svelte';

  /**
   * CallToggle: one button of `CallControls` (#668). With `pressed` it is a toggle (`aria-pressed`);
   * without, a plain action; `danger` paints the hang-up. `label` is the accessible name and must be the
   * same whatever the state ("Microphone", not "Mute"): the state is `pressed`.
   */
  interface Props extends Omit<HTMLButtonAttributes, 'class' | 'children' | 'aria-label' | 'aria-pressed'> {
    icon: IconSource;
    label: string;
    /** Makes it a toggle. `true` means the thing is on (microphone on, camera on). */
    pressed?: boolean;
    /** The destructive action (leave, hang up). */
    danger?: boolean;
    /** 36 px instead of 44 px, for a pointer-only desktop. */
    compact?: boolean;
    class?: string;
  }
  let {
    icon,
    label,
    pressed,
    danger = false,
    compact = false,
    class: className = '',
    type = 'button',
    ...rest
  }: Props = $props();
</script>

<button
  {...rest}
  {type}
  aria-label={label}
  aria-pressed={pressed === undefined ? undefined : pressed}
  class="ca-call-toggle {className}"
  data-danger={danger ? '' : undefined}
  data-compact={compact ? '' : undefined}
>
  <IconSlot {icon} size={compact ? 18 : 20} />
</button>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-call-toggle {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: var(--ca-touch-target);
      height: var(--ca-touch-target);
      padding: 0;
      border: var(--ca-border-width) solid var(--ca-outline-default);
      border-radius: 50%;
      background: var(--ca-surface-raised);
      color: var(--ca-text-primary);
      touch-action: manipulation;
    }
    .ca-call-toggle[data-compact] {
      width: var(--ca-control-height);
      height: var(--ca-control-height);
    }
    .ca-call-toggle:hover { background: var(--ca-surface-overlay); }
    /* Off (a muted microphone) reads as the quiet state; on is the filled brand one. */
    .ca-call-toggle[aria-pressed='true'] {
      background: var(--ca-brand-main);
      border-color: var(--ca-brand-main);
      color: var(--ca-brand-contrast);
    }
    .ca-call-toggle[data-danger] {
      background: var(--ca-semantic-error);
      border-color: var(--ca-semantic-error);
      color: var(--ca-semantic-error-contrast);
    }
    .ca-call-toggle:disabled { opacity: var(--ca-call-toggle-opacity, 0.5); }
    @media (prefers-reduced-motion: no-preference) {
      .ca-call-toggle { transition: background-color var(--ca-paint-fast) var(--ca-ease-standard); }
    }
    @media (forced-colors: active) {
      .ca-call-toggle { border-color: ButtonText; }
      .ca-call-toggle[aria-pressed='true'] { background: Highlight; color: HighlightText; border-color: Highlight; }
    }
}
</style>
