<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { progress } from '../../i18n/groups/progress.js';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import { numberWriter } from '../../utils/format.js';
  import ProgressBar from './ProgressBar.svelte';
  import { targetStanding } from '../../utils/target-standing.js';
  import './progress-extra.css';

  /** Other attributes go to the element with the role (`aria-valuetext`, `aria-labelledby`, `data-testid`); the role and values stay owned. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role' | 'aria-valuenow' | 'aria-valuemin' | 'aria-valuemax'> {
    value?: number;
    max?: number;
    indeterminate?: boolean;
    /** `'ring'`: a circle, for a goal inside a card; `children` is written in its middle. */
    shape?: 'bar' | 'ring';
    /** Ring only: what its middle says (the percent, an icon). The number for assistive technology is on the ring. */
    children?: Snippet;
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
    /**
     * What `value` should be by now, against the goal `max`: success once the goal is reached, warning below the
     * pace, neutral otherwise, and said in the value text. See `targetStanding`. An explicit `tone` wins.
     */
    expected?: number;
    /** Share of `expected` under which it is behind. Default 1; `0.9` allows 10% short. */
    paceFloor?: number;
  }

  let { shape = 'bar', children, tone, marker, expected, paceFloor, ...rest }: Props = $props();

  const msg = useMessages(progress);
  const locale = useLocale();
  const write = $derived(numberWriter(locale));
  const target = $derived(rest.indeterminate ? undefined : marker);
  const at = $derived(target === undefined ? undefined : Math.min(1, Math.max(0, target / (rest.max ?? 100))));
  // A `marker` is said with the value, and past the end the value is said with its limit.
  const standing = $derived(
    expected === undefined || rest.indeterminate
      ? undefined
      : targetStanding(rest.value ?? 0, rest.max ?? 100, expected, paceFloor)
  );
  const colour = $derived(tone ?? (standing === 'ahead' ? 'success' : standing === 'behind' ? 'warning' : standing ? 'neutral' : 'brand'));
  const said = $derived.by(() => {
    const { value = 0, max = 100, indeterminate } = rest;
    const amount =
      target !== undefined
        ? msg().progress.target(write(value), write(max), write(target))
        : indeterminate || (value <= max && !standing)
          ? undefined
          : msg().progress.over(write(value), write(max));
    if (amount === undefined) return {};
    return { 'aria-valuetext': standing ? `${amount}, ${msg().progress[standing]}` : amount };
  });
</script>

{#snippet mark()}
  {#if at !== undefined}<span class="ca-x-progress-marker" style="--ca-x-at:{at}" aria-hidden="true"></span>{/if}
{/snippet}

{#snippet ring(pct: number | null)}
  <svg class="ca-x-progress-ring" viewBox="0 0 64 64" aria-hidden="true" data-indeterminate={pct === null ? '' : undefined}>
    <circle class="ca-x-progress-rail" cx="32" cy="32" r="29" />
    <!-- pathLength makes the dash a percentage. -->
    <circle class="ca-x-progress-arc" cx="32" cy="32" r="29" pathLength="100" stroke-dasharray="100" stroke-dashoffset={100 - (pct ?? 25)} />
    {#if at !== undefined}<line class="ca-x-progress-tick" transform="rotate({at * 360} 32 32)" x1="57" x2="65" y1="32" y2="32" />{/if}
  </svg>
  {#if children}<span class="ca-x-progress-middle" aria-hidden="true">{@render children()}</span>{/if}
{/snippet}

<ProgressBar {...said} {...rest} {mark} data-tone={colour === 'brand' ? undefined : colour} data-shape={shape === 'ring' ? shape : undefined} body={shape === 'ring' ? ring : undefined} />
