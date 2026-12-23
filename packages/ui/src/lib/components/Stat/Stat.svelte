<script lang="ts">
  /**
   * Stat — a card-less statistic: label, big number, optional unit, trend and hint.
   * It has no surface, border or padding and inherits its colour from the container, so it sits
   * inside a Card, a panel or a flex/grid row. `KpiCard` is a Stat inside a Card.
   *
   *   <Stat label="Leads this week" value="128" hint="12 more than last week" />
   *   <Stat label="Reply rate" value="18" unit="%" trend={-2.4} size="sm" />
   *
   * Semantics are a description list: the label is the `<dt>`, the value the `<dd>`.
   */
  import { getContext, type Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { KPI_CONTEXT, type KpiContext } from './context.js';
  import { routed } from '../../utils/route-link.js';
  import { statValue } from './stat-value.svelte.js';
  import './stat.css';
  import { formatTrend } from '../../utils/count.js';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import { kpiCard } from '../../i18n/groups/kpiCard.js';
  const t = useMessages(kpiCard);
  const locale = useLocale();

  /** Other attributes go to the `<dl>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDListElement>, 'class' | 'children'> {
    /** What is measured. Wraps when the container is narrow or the text is enlarged: it is never cut. */
    label: string;
    /** Sits right after the label, on its line: a help tip or a small action. It does not make the stat taller. */
    labelEnd?: Snippet;
    /**
     * `'auto'`: in a container up to 15rem wide the number is written in compact notation ("R$1.2M"); screen
     * readers still get the full value. The stat then takes its container's width.
     */
    compact?: 'auto';
    /**
     * The number (or short text). Tabular numerals, never wraps. `null` is "no data yet": it reads "No data"
     * in the same box as a number, so the layout does not move when data arrives.
     */
    value: string | number | null;
    /**
     * How a number is written, in the app's locale: `'number'` (grouping), `'currency'` (see `currency`) or
     * `'percent'` (the number is already in percent points: `18.4` is "18.4%"). Without it a number is written as is.
     */
    format?: 'number' | 'currency' | 'percent';
    /** ISO 4217 code for `format="currency"`. Default `'BRL'`, as the money helpers. */
    currency?: string;
    /**
     * A new number counts from the old one in 350 ms (ease-out, tabular numerals, no width jump). Off under
     * `prefers-reduced-motion`; the first render never animates. Screen readers get the final value at once. Default true.
     */
    animate?: boolean;
    /** Unit shown after the value (`%`, `ms`, `users`). */
    unit?: string;
    /** Secondary caption below the value ("12 more than last week"). */
    hint?: string;
    /** Percentage change. The arrow follows the sign (up, down, none for zero); the colour follows `trendTone`. */
    trend?: number;
    /**
     * Which direction of `trend` is good news. `'positive-up'` (the colouring without a tone): a rise is green, a fall red.
     * `'positive-down'` (churn, cost, latency): a fall is green, a rise red. `'neutral'`: no judgement, both muted.
     * Setting a tone also makes the accessible label say "better" or "worse"; a zero change is always neutral.
     */
    trendTone?: 'positive-up' | 'positive-down' | 'neutral';
    /** Value size: `'sm'` (17px), `'md'` (24px, the default), `'lg'` (36px). */
    size?: 'sm' | 'md' | 'lg';
    /** Text alignment inside the stat. */
    align?: 'start' | 'center';
    /** Where the label sits: `'above'` the number (default) or `'below'` it. Visual only: the `<dt>` stays first in the DOM. */
    labelPlacement?: 'above' | 'below';
    /** `'upper'` (default): uppercase overline label. `'sentence'`: the text as written, no tracking. */
    labelCase?: 'upper' | 'sentence';
    /** Font of the number: the theme's `'display'` font (default) or the UI `'sans'` font. */
    valueFont?: 'display' | 'sans';
    /** Loading placeholder: same size as the loaded stat, announced as busy. */
    skeleton?: boolean;
    class?: string;
  }

  let {
    label, labelEnd, value, format, currency, compact, animate = true, unit, hint, trend, trendTone,
    size = 'md',
    align = 'start',
    labelPlacement = 'above',
    labelCase = 'upper',
    valueFont = 'display',
    skeleton = false,
    class: className = '',
    ...rest
  }: Props = $props();

  // Inside a KpiCard the parts also carry its documented `ca-kpi__*` classes (rendered in the markup, so SSR has them).
  const card = getContext<KpiContext | undefined>(KPI_CONTEXT);
  const kpi = card ? 'ca-kpi' : null;
  const k = (part: string) => (kpi ? ` ${kpi}__${part}` : '');

  const v = statValue(() => ({
    value, format, currency, animate, compact: compact === 'auto', noData: t().kpiCard.noData, locale: locale(),
  }));
  const error = $derived(skeleton ? undefined : card?.error || undefined);
  const linked = $derived(!!(card?.href || card?.onclick));
  const valueId = $props.id();

  const isUp   = $derived(trend !== undefined && trend > 0);
  const isDown = $derived(trend !== undefined && trend < 0);
  const trendLabel = $derived(trend !== undefined ? formatTrend(trend, locale()) : null);
  // good / bad / neutral: the verdict the colour (and, once a tone is set, the label) expresses.
  const verdict = $derived.by(() => {
    if (trendTone === 'neutral' || (!isUp && !isDown)) return 'neutral';
    return isUp === (trendTone !== 'positive-down') ? 'good' : 'bad';
  });
  const trendAria = $derived(
    trendLabel === null ? undefined
      : trendTone && verdict !== 'neutral'
        ? t().kpiCard.trendJudged(trendLabel, verdict === 'good')
        : t().kpiCard.trend(trendLabel)
  );
</script>

<dl
  {...rest}
  class="ca-stat {className}"
  data-size={size}
  data-align={align}
  data-label-placement={labelPlacement}
  data-label-case={labelCase}
  data-value-font={valueFont}
  data-skeleton={skeleton ? '' : undefined}
  data-compact={v.short === null ? undefined : ''}
  aria-busy={skeleton ? 'true' : undefined}
>
  <dt class="ca-stat__label{k('title')}">{#if card?.href}<a class="ca-x-stat-link" href={card.href} aria-label={card.linkLabel} aria-describedby={valueId} onclick={routed(card.onclick)}>{label}</a>{:else if card?.onclick}<button type="button" class="ca-x-stat-link" aria-label={card.linkLabel} aria-describedby={valueId} onclick={card.onclick}>{label}</button>{:else}{label}{/if}{#if labelEnd}<span class="ca-x-stat-label-end">{@render labelEnd()}</span>{/if}</dt>
  <dd class="ca-stat__value{k('value')}" id={linked ? valueId : undefined} data-empty={!error && value === null ? '' : undefined} data-error={error ? '' : undefined}>
    {#if error}{typeof error === 'string' ? error : t().kpiCard.error}{#if card?.onretry}<button type="button" class="ca-x-stat-retry" onclick={card.onretry}>{t().kpiCard.retry}</button>{/if}{:else}
    {#if v.counting !== null || v.short !== null}<span aria-hidden="true">{#if v.short !== null}<span class="ca-x-stat-full">{v.counting ?? v.shown}</span><span class="ca-x-stat-compact">{v.short}</span>{:else}{v.counting}{/if}</span><span class="ca-sr-only">{v.shown}</span>{:else}{v.shown}{/if}{#if unit && value !== null}<span class="ca-stat__unit{k('unit')}">{unit}</span>{/if}{/if}
  </dd>
  {#if trendLabel && !error}
    <dd
      class={[`ca-stat__trend${k('trend')}`, {
        'ca-stat__trend--up': isUp, 'ca-stat__trend--down': isDown,
        'ca-kpi__trend--up': kpi && isUp, 'ca-kpi__trend--down': kpi && isDown,
      }]}
      data-tone={verdict}
      aria-label={trendAria}
    >
      {#if isUp || isDown}<span aria-hidden="true">{isUp ? '↑' : '↓'}</span>{trendLabel.slice(1)}{:else}{trendLabel}{/if}
    </dd>
  {/if}
  {#if hint}<dd class="ca-stat__hint">{hint}</dd>{/if}
</dl>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-stat {
      display: flex;
      flex-direction: column;
      gap: var(--ca-stat-gap, var(--ca-space-1-5));
      margin: 0;
      padding: 0;
      min-width: 0;
      text-align: start;
      color: inherit;
    }
    .ca-stat[data-align='center'] { text-align: center; align-items: center; }
    .ca-stat[data-size='sm'] { --ca-stat-value-size: var(--ca-font-size-h5); }
    .ca-stat[data-size='md'] { --ca-stat-value-size: var(--ca-font-size-h3); }
    .ca-stat[data-size='lg'] { --ca-stat-value-size: var(--ca-font-size-h1); }

    .ca-stat__label {
      margin: 0;
      min-width: 0;
      max-width: 100%;
      overflow-wrap: break-word;
      font-size: var(--ca-stat-label-size, var(--ca-font-size-micro));
      font-weight: var(--ca-stat-label-weight, var(--ca-font-weight-semibold));
      color: var(--ca-text-secondary);
      text-transform: uppercase;
      letter-spacing: var(--ca-overline-tracking);
      line-height: var(--ca-line-height-snug);
    }
    .ca-stat[data-label-case='sentence'] .ca-stat__label { text-transform: none; letter-spacing: normal; }
    /* Below: the label moves after the number visually; the <dt> stays first in the DOM (it names the <dd>). */
    .ca-stat[data-label-placement='below'] .ca-stat__label { order: 1; }
    .ca-stat[data-label-placement='below'] .ca-stat__trend,
    .ca-stat[data-label-placement='below'] .ca-stat__hint { order: 2; }

    .ca-stat__value {
      display: flex;
      align-items: baseline;
      gap: var(--ca-space-1);
      margin: var(--ca-space-0-5) 0 0;
      /* One line while it fits; a value wider than its tile (a range, 200% text, WCAG 1.4.12 spacing) wraps
         at its spaces instead of running into the next tile (#1865), never between two digits (#2246). */
      flex-wrap: wrap;
      overflow-wrap: break-word;
      font-size: var(--ca-stat-value-size);
      font-family: var(--ca-stat-value-font, var(--ca-font-display));
      font-weight: var(--ca-stat-value-weight, var(--ca-font-weight-heading));
      font-variant-numeric: tabular-nums;
      color: var(--ca-text-primary);
      line-height: var(--ca-stat-value-line-height, 1);
      letter-spacing: var(--ca-heading-tracking);
    }
    .ca-stat[data-value-font='sans'] .ca-stat__value { font-family: var(--ca-stat-value-font, var(--ca-font-sans)); }
    .ca-stat[data-align='center'] .ca-stat__value { justify-content: center; }
    /* Quiet text beside or instead of the number: the unit, and the word shown when there is no data. */
    .ca-stat__value[data-empty],
    .ca-stat__value[data-error],
    .ca-stat__unit {
      font-family: var(--ca-font-sans);
      font-size: var(--ca-font-size-body2);
      font-weight: var(--ca-font-weight-regular);
      letter-spacing: normal;
      color: var(--ca-text-secondary);
    }
    /* No data: the word fills the box a number would, so the card does not change height. */
    .ca-stat__value[data-empty] { align-items: center; min-height: var(--ca-stat-value-size); }
    /* #2492: a failed query takes the box of the number too, with the number's line, so nothing moves. */
    .ca-stat__value[data-error] { align-items: center; column-gap: var(--ca-space-2); line-height: var(--ca-stat-value-size); color: var(--ca-semantic-error); }
    .ca-x-stat-retry { position: relative; z-index: 1; padding: 0; border: 0; background: none; font: inherit; line-height: inherit; color: var(--ca-text-primary); text-decoration: underline; }
    /* The one link or button of a KpiCard: the title, stretched over the whole card. */
    .ca-x-stat-link { padding: 0; border: 0; background: none; font: inherit; color: inherit; letter-spacing: inherit; text-transform: inherit; text-align: inherit; text-decoration: none; }
    .ca-x-stat-link::after { content: ''; position: absolute; inset: 0; border-radius: inherit; }
    .ca-x-stat-link:focus-visible { outline: none; }
    .ca-x-stat-link:focus-visible::after { outline: var(--ca-border-width-strong) solid var(--ca-brand-main); outline-offset: calc(-1 * var(--ca-border-width-strong)); }

    .ca-stat__trend {
      display: inline-flex;
      align-items: center;
      gap: var(--ca-space-0-5);
      margin: 0;
      align-self: flex-start;
      font-size: var(--ca-font-size-micro);
      font-weight: var(--ca-font-weight-semibold);
      font-variant-numeric: tabular-nums;
      border-radius: var(--ca-radius-pill);
      padding: var(--ca-space-0-5) var(--ca-space-2);
    }
    .ca-stat[data-align='center'] .ca-stat__trend { align-self: center; }
    .ca-stat__trend[data-tone='good'] { color: var(--ca-semantic-success); background: color-mix(in oklab, var(--ca-semantic-success) 8%, transparent); }
    .ca-stat__trend[data-tone='bad']  { color: var(--ca-semantic-error);   background: color-mix(in oklab, var(--ca-semantic-error)   8%, transparent); }
    .ca-stat__trend[data-tone='neutral'] { color: inherit; }

    .ca-stat__hint {
      margin: 0;
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-hint);
      line-height: var(--ca-line-height-snug);
    }
}
</style>
