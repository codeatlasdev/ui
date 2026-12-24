<script lang="ts">
  /**
   * TeamPulse: the anonymous team view of a mood check-in. Under `minAnswers` it says only how many answered: no
   * per-step number reaches the DOM, and the floor is 3 whatever is passed, so a lone answer is never readable. The
   * server has to hold the same line: do not send `counts` for a team that is too small.
   *
   *   <TeamPulse data={{ answered: 7, total: 9, counts: { good: 4, okay: 3 } }} />
   */
  import type { HTMLAttributes } from 'svelte/elements';
  import { moodCheckin } from '../../i18n/groups/moodCheckin.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import Button from '../Button/Button.svelte';
  import Skeleton from '../Skeleton/Skeleton.svelte';
  import { type MoodItem, moodSteps } from './mood.js';

  /** Other attributes go to the root `<section>`. */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'children'> {
    /** Absent while it loads. */
    data?: { answered: number; total: number; counts?: Record<string, number> };
    /** Fewest answers before the distribution shows. Never under 3. */
    minAnswers?: number;
    items?: MoodItem[];
    /** Title. Default: "Team today". */
    label?: string;
    /** The load failed: says so, with "Try again" when `onretry` is given. */
    error?: unknown;
    onretry?: () => void;
    class?: string;
  }

  let { data, minAnswers = 5, items, label, error, onretry, class: className = '', ...rest }: Props = $props();

  const t = useMessages(moodCheckin);
  const uid = $props.id();
  const steps = $derived(items ?? moodSteps(t().moodCheckin.steps));
  const min = $derived(Math.max(3, minAnswers));
  const counts = $derived(data && data.answered >= min ? data.counts : undefined);
  const sum = $derived(steps.reduce((n, s) => n + (counts?.[s.value] ?? 0), 0));
  const percent = (value: string) => (sum ? Math.round(((counts?.[value] ?? 0) / sum) * 100) : 0);
</script>

<section {...rest} class="ca-pulse {className}" aria-labelledby="{uid}-t" aria-busy={(!data && !error) || undefined}>
  <div class="ca-pulse__head">
    <p class="ca-pulse__title" id="{uid}-t">{label ?? t().moodCheckin.team}</p>
    {#if data && !error}<p class="ca-pulse__answered">{t().moodCheckin.answered(data.answered, data.total)}</p>{/if}
  </div>
  {#if error}
    <p class="ca-pulse__note" role="alert">{t().moodCheckin.error}</p>
    {#if onretry}<Button variant="outlined" size="sm" onclick={onretry}>{t().moodCheckin.retry}</Button>{/if}
  {:else if !data}
    <span class="ca-sr-only" role="status">{t().moodCheckin.loading}</span>
    <Skeleton variant="rectangular" class="ca-pulse__skeleton" />
  {:else if !counts}
    <p class="ca-pulse__note">{data.answered ? t().moodCheckin.hidden(min) : t().moodCheckin.none}</p>
  {:else}
    <ul class="ca-pulse__steps">
      {#each steps as step (step.value)}
        {@const Icon = step.icon}
        <li class="ca-pulse__step" data-tone={step.tone}>
          <Icon size={20} />
          <span class="ca-pulse__word" aria-hidden="true">{step.label}</span>
          <span class="ca-pulse__bar" aria-hidden="true"><span class="ca-pulse__fill" style="--_pulse-share:{percent(step.value)}%"></span></span>
          <span class="ca-pulse__count" aria-hidden="true">{counts[step.value] ?? 0}</span>
          <span class="ca-sr-only">{t().moodCheckin.line(step.label, counts[step.value] ?? 0, percent(step.value))}</span>
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-pulse { display: flex; flex-direction: column; gap: var(--ca-space-3); min-width: 0; max-width: var(--ca-pulse-max-width, calc(var(--ca-space-24) * 5)); }
    .ca-pulse__head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: var(--ca-space-1) var(--ca-space-3); }
    .ca-pulse__title { margin: 0; font-size: var(--ca-font-size-body1); font-weight: var(--ca-font-weight-semibold); color: var(--ca-text-primary); }
    .ca-pulse__answered, .ca-pulse__note { margin: 0; font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); font-variant-numeric: tabular-nums; }
    .ca-pulse :global(.ca-pulse__skeleton) { inline-size: 100%; block-size: var(--ca-space-24); }
    .ca-pulse__steps { display: flex; flex-direction: column; gap: var(--ca-space-2); margin: 0; padding: 0; list-style: none; }
    .ca-pulse__step {
      --ca-pulse-tone: var(--ca-text-secondary);
      --ca-pulse-word: var(--ca-pulse-word-width, var(--ca-space-20));
      display: grid;
      grid-template-columns: auto var(--ca-pulse-word) minmax(0, 1fr) var(--ca-space-6);
      align-items: center;
      gap: var(--ca-space-2);
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-primary);
    }
    .ca-pulse__step :global(svg) { color: var(--ca-pulse-tone); }
    .ca-pulse__step[data-tone='danger'] { --ca-pulse-tone: var(--ca-semantic-error); }
    .ca-pulse__step[data-tone='warning'] { --ca-pulse-tone: var(--ca-semantic-warning); }
    .ca-pulse__step[data-tone='info'] { --ca-pulse-tone: var(--ca-semantic-info); }
    .ca-pulse__step[data-tone='success'] { --ca-pulse-tone: var(--ca-semantic-success); }
    .ca-pulse__bar { block-size: var(--ca-space-2); border-radius: var(--ca-radius-pill); background: var(--ca-action-hover); overflow: hidden; }
    .ca-pulse__fill { display: block; block-size: 100%; inline-size: var(--_pulse-share); background: var(--ca-pulse-tone); }
    .ca-pulse__count { text-align: end; font-variant-numeric: tabular-nums; }
    @media (forced-colors: active) {
      .ca-pulse__bar { border: var(--ca-border-width) solid CanvasText; }
      .ca-pulse__fill { background: Highlight; forced-color-adjust: none; }
    }
}
</style>
