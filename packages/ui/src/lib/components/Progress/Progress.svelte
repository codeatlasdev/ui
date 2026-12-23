<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { progress } from '../../i18n/groups/progress.js';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import { numberWriter } from '../../utils/format.js';

  /** Other attributes go to the element with the role (`aria-valuetext`, `aria-labelledby`, `data-testid`); the role and values stay owned. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role' | 'aria-valuenow' | 'aria-valuemin' | 'aria-valuemax'> {
    value?: number;
    max?: number;
    indeterminate?: boolean;
    class?: string;
    label?: string;
    /**
     * Bar height: `'sm'` (4px), `'md'` (6px) or `'lg'` (8px, the default). For another height set
     * `--ca-progress-height` on the element or an ancestor; the ends stay pill-shaped.
     */
    size?: 'sm' | 'md' | 'lg';
    /** A target on the same scale as `value`: a tick on the track, also said in the value text. */
    marker?: number;
    /** A measurement against a range (`role="meter"`), not the progress of a task. Ignored while `indeterminate`. */
    meter?: boolean;
    /** A status colour for the bar (over budget, behind, done). Colour is not the only signal: keep the number beside it. */
    tone?: 'brand' | 'success' | 'warning' | 'error' | 'info';
  }

  let {
    value = 0,
    max = 100,
    indeterminate = false,
    class: className = '',
    label,
    size = 'lg',
    marker,
    meter = false,
    tone = 'brand',
    ...rest
  }: Props = $props();

  const msg = useMessages(progress);
  const locale = useLocale();
  const write = $derived(numberWriter(locale));
  const target = $derived(indeterminate ? undefined : marker);
  const at = (n: number) => Math.min(1, Math.max(0, n / max));

  let pct = $derived(
    indeterminate ? null : Math.min(100, Math.max(0, (value / max) * 100))
  );
</script>

<div
  aria-label={label}
  aria-valuetext={target !== undefined
    ? msg().progress.target(write(value), write(max), write(target))
    : !indeterminate && value > max
      ? msg().progress.over(write(value), write(max))
      : undefined}
  {...rest}
  class="ca-progress {className}"
  data-size={size}
  data-tone={tone === 'brand' ? undefined : tone}
  role={meter && !indeterminate ? 'meter' : 'progressbar'}
  aria-valuenow={indeterminate ? undefined : value}
  aria-valuemin={0}
  aria-valuemax={max}
>
  <div class="ca-progress__track">
    <div
      class="ca-progress__indicator{indeterminate ? ' ca-progress__indicator--indeterminate' : ''}"
      style={!indeterminate && pct !== null ? `width:${pct}%` : undefined}
    ></div>
    {#if target !== undefined}<span class="ca-x-progress-marker" style="--ca-x-at:{at(target)}" aria-hidden="true"></span>{/if}
  </div>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-progress {
      width: 100%;
    }
    /* A consumer's --ca-progress-height (on the element or an ancestor) wins over the size steps. */
    .ca-progress[data-size='sm'] { --_h: var(--ca-space-1); }
    .ca-progress[data-size='md'] { --_h: var(--ca-space-1-5); }
    .ca-progress[data-size='lg'] { --_h: var(--ca-space-2); }

    /* #2508: the status fills; `--ca-progress-bar` set by the app still wins. */
    .ca-progress[data-tone='success'] { --_tone: var(--ca-semantic-success); }
    .ca-progress[data-tone='warning'] { --_tone: var(--ca-semantic-warning); }
    .ca-progress[data-tone='error'] { --_tone: var(--ca-semantic-error-fill); }
    .ca-progress[data-tone='info'] { --_tone: var(--ca-semantic-info); }

    .ca-progress__track {
      width: 100%;
      height: var(--ca-progress-height, var(--_h, var(--ca-space-2)));
      background: var(--ca-progress-track, var(--ca-outline-default));
      border-radius: var(--ca-radius-pill);
      overflow: hidden;
      position: relative;
    }

    .ca-progress__indicator {
      height: 100%;
      background: var(--ca-progress-bar, var(--_tone, var(--ca-brand-main)));
      border-radius: var(--ca-radius-pill);
      transition: width calc(var(--ca-duration-base) * var(--ca-paint-scale, 1)) var(--ca-ease-standard);
    }

    /* The target, placed inside the track at both ends; a body-coloured edge keeps it visible on the fill. */
    .ca-x-progress-marker {
      position: absolute;
      inset-block: 0;
      inset-inline-start: calc((100% - var(--ca-border-width-strong)) * var(--ca-x-at));
      inline-size: var(--ca-border-width-strong);
      background: var(--ca-text-primary);
      box-shadow: 0 0 0 var(--ca-border-width) var(--ca-bg-body);
    }
    @media (forced-colors: active) {
      .ca-x-progress-marker { forced-color-adjust: none; background: CanvasText; box-shadow: 0 0 0 var(--ca-border-width) Canvas; }
    }

    .ca-progress__indicator--indeterminate {
      width: 40% !important;
      animation: ca-progress-shimmer var(--ca-duration-loop) var(--ca-ease-standard) infinite;
    }

    @keyframes ca-progress-shimmer {
      0%   { transform: translateX(-150%); }
      100% { transform: translateX(350%); }
    }
}
</style>
