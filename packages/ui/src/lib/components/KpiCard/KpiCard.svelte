<script lang="ts">
  import { setContext, type Snippet } from 'svelte';
  import type { ComponentProps } from 'svelte';
  import { devWarn } from '../../utils/dev-warn.js';
  import { KPI_CONTEXT, type KpiContext } from '../Stat/context.js';
  import type { IconSource } from '../../types.js';
  import type { CatTone } from '../../theme/cat-tones.js';
  import IconSlot from '../IconSlot.svelte';
  import Card from '../Card/Card.svelte';
  import Stat from '../Stat/Stat.svelte';
  import KpiNested from './KpiNested.svelte';

  /** Other attributes go to the root `<Card>`, which forwards them to its element. */
  interface BaseProps extends Omit<ComponentProps<typeof Card>, 'title' | 'value' | 'format' | 'currency' | 'animate' | 'unit' | 'hint' | 'trend' | 'trendTone' | 'icon' | 'iconStyle' | 'tone' | 'chart' | 'skeleton' | 'onclick' | 'href' | 'class' | 'elevation' | 'gap' | 'children'> {
    title:   string;
    /** A help tip or small action right after the title, on its line: the card keeps its height. */
    labelEnd?: Snippet;
    /** `'auto'`: a narrow card writes the number in compact notation; screen readers get it whole. See Stat. */
    compact?: 'auto';
    /** `'number'`, `'currency'` or `'percent'` (percent points), written in the app's locale. See Stat. */
    format?: 'number' | 'currency' | 'percent';
    /** ISO 4217 code for `format="currency"`. Default `'BRL'`. */
    currency?: string;
    /** A new number counts from the old one (350 ms), off under reduced motion. Default true. */
    animate?: boolean;
    unit?:   string;
    /**
     * One line of context under the number ("4 deals · 0 new in 14 days"). A number alone tells little:
     * give a `hint` or a `trend`, or `hint=""` when it really stands alone (otherwise dev builds warn).
     */
    hint?:   string;
    trend?:  number;
    /** Which direction of `trend` is good news: `'positive-up'` (default colouring), `'positive-down'` (churn, cost, latency) or `'neutral'`. See Stat. */
    trendTone?: 'positive-up' | 'positive-down' | 'neutral';
    /** Lucide icon component; size and color are managed by KpiCard */
    icon?:   IconSource;
    /**
     * How the icon shows: `'corner'` (default) is the bare 16px icon in the top corner; `'tile'` puts it
     * in a tinted rounded square above the label and sets the number in the large size. Size and tint:
     * `--ca-kpi-tile-size`, `--ca-kpi-tile-bg`.
     */
    iconStyle?: 'corner' | 'tile';
    /** Colour of the icon and its tile: `cat-1` to `cat-8` for the kind of thing measured, or a status. A tile defaults to `brand`. */
    tone?: 'brand' | 'success' | 'warning' | 'error' | CatTone;
    /**
     * A chart under the number, usually `<TrendLine data={...} />` (one SVG, no chart library); the charts
     * `Sparkline` when it needs a tooltip. A snippet, not a data prop: the charts subpath (and the `echarts`
     * peer) stays out of the core entry. Give the chart its own accessible name when it carries information.
     */
    chart?: Snippet;
    /** Where the number leads: the whole card is the link, named by `title` and described by the value. */
    href?: string;
    /** Makes the whole card a button (with `href`, runs before the navigation). `labelEnd` controls stay clickable. */
    onclick?: (event: MouseEvent) => void;
    /** Accessible name of that link or button. Default: `title`; keep the title inside it. */
    linkLabel?: string;
    /** The query failed: the text (yours, or "Could not load") takes the number's place, at the same height. */
    error?: boolean | string;
    /** Shows a retry button beside the error. */
    onretry?: () => void;
    /** Under the number and the chart: a target bar, a note. */
    footer?: Snippet;
    class?:  string;
    /** Not rendered: draw a chart in `chart` and anything else in `footer`. */
    children?: never;
  }

  type Props = BaseProps &
    (
      | {
          /** Loading placeholder: same size as the loaded card, announced as busy. It needs no `value`. */
          skeleton: true; value?: string | number | null;
        }
      | { skeleton?: boolean;
          /** The number. `null` is "no data yet": "No data" in the box a number fills. See Stat. */
          value: string | number | null;
        }
    );

  let { title, labelEnd, compact, value, format, currency, animate = true, unit, hint, trend, trendTone, icon, iconStyle = 'corner', tone, chart, skeleton = false, href, onclick, linkLabel, error, onretry, footer, target, class: className = '', children, ...rest }: Props = $props();

  // Stat renders the `.ca-kpi__*` classes apps target while it sits inside a KpiCard.
  setContext(KPI_CONTEXT, {
    get href() { return href; },
    get target() { return target; },
    get onclick() { return onclick; },
    get linkLabel() { return linkLabel; },
    get error() { return error; },
    get onretry() { return onretry; },
  } satisfies KpiContext);

  const tile = $derived(iconStyle === 'tile');

  $effect(() => {
    if (children) devWarn(
        'kpi-children',
      `<KpiCard title="${title}"> does not render its children: put a chart in the \`chart\` snippet and anything else in \`footer\`.`);
  });
  $effect(() => {
    if (!skeleton && !error && trend === undefined && hint === undefined)
      devWarn(
        'kpi-no-context',
        `<KpiCard title="${title}"> has no \`hint\` and no \`trend\`: a number alone does not say whether it is good. Add one line of context, or pass \`hint=""\` when it really stands alone.`
      );
  });
</script>

<!-- A KpiCard is a Stat inside a Card: the label, number and trend typography come from Stat. -->
<Card {...rest} elevation={3} class="ca-kpi {className}" {skeleton} gap={chart || footer ? 'md' : undefined} data-linked={href || onclick ? '' : undefined}>
  <div class="ca-kpi__inner" data-icon-style={icon && iconStyle === 'tile' ? 'tile' : undefined} data-tone={icon ? tone ?? (tile ? 'brand' : undefined) : undefined}>
    {#if icon && tile}
      <span class="ca-kpi__icon" aria-hidden="true">
        <IconSlot {icon} size={20} stroke-width={1.75} />
      </span>
    {/if}
    <Stat label={title} {labelEnd} {compact} value={value ?? null} {format} {currency} {animate} {unit} {hint} {trend} {trendTone} size={tile ? 'lg' : undefined} />
    {#if icon && !tile}
      <span class="ca-kpi__icon" aria-hidden="true">
        <IconSlot {icon} size={16} stroke-width={1.75} />
      </span>
    {/if}
  </div>
  {#if chart}
    <div class="ca-kpi__chart"><KpiNested children={chart} /></div>
  {/if}
  {#if footer}
    <div class="ca-kpi__footer"><KpiNested children={footer} /></div>
  {/if}
</Card>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* The card is at least as wide as its number (an unbreakable word, #1157): it grows before it cuts digits (#1657). */
    :global(.ca-kpi) { min-width: min-content; }

    /* The card already pads its content: the inner box only places the icon beside the label. */
    .ca-kpi__inner {
      position: relative;
      min-width: 0;
    }

    /* #2492: a linked card is one target. The title's link covers it, so nothing in between may be positioned. */
    :global(.ca-kpi[data-linked]) { position: relative; }
    :global(.ca-kpi[data-linked]:hover) { --ca-surface-tint: linear-gradient(var(--ca-action-hover), var(--ca-action-hover)); }
    :global(.ca-kpi[data-linked]:active) { --ca-surface-tint: linear-gradient(var(--ca-action-selected), var(--ca-action-selected)); }
    .ca-kpi__inner:has(:global(.ca-x-stat-link)) { position: static; }
    .ca-kpi__inner:has(:global(.ca-x-stat-link)) .ca-kpi__icon { inset-block-start: var(--ca-card-padding, var(--ca-space-5)); inset-inline-end: var(--ca-card-padding, var(--ca-space-5)); }
    :global(.ca-kpi[data-linked]) :global(.ca-x-stat-label-end) { position: relative; z-index: 2; }

    /* A long amount at a larger text size stops growing before its card is wider than the page (#2237). */
    .ca-kpi__inner :global(.ca-stat:not([data-compact]) .ca-stat__value:not([data-error])) { font-size: var(--ca-stat-value-font-size, min(var(--ca-stat-value-size), 12cqi)); }

    /* The chart sizes itself to the card, so it must not size the card: without `contain` its canvas, set to the width
       it had, would keep the card from shrinking back (the card is at least as wide as its content, above). */
    .ca-kpi__chart { min-width: 0; contain: inline-size; margin-block-start: auto; } /* on one line across a row */

    .ca-kpi__icon {
      position: absolute;
      inset-block-start: 0;
      inset-inline-end: 0;
      display: flex;
      align-items: center;
      color: var(--ca-text-hint);
      line-height: 0;
      margin-top: var(--ca-border-width);
    }

    .ca-kpi__inner[data-tone] .ca-kpi__icon { --ca-kpi-tile-tone: var(--ca-brand-main); color: var(--ca-kpi-tile-tone); }

    /* Keep the label clear of the icon. */
    .ca-kpi__inner:not([data-icon-style='tile']):has(.ca-kpi__icon) :global(.ca-stat__label) {
      padding-inline-end: var(--ca-space-6);
    }

    /* Tile: the icon sits in flow above the label in a tinted rounded square. */
    .ca-kpi__inner[data-icon-style='tile'] {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: var(--ca-space-3);
    }
    .ca-kpi__inner[data-icon-style='tile'] :global(.ca-stat) { align-self: stretch; }
    .ca-kpi__inner[data-icon-style='tile'] .ca-kpi__icon {
      position: static;
      flex-shrink: 0;
      justify-content: center;
      width: var(--ca-kpi-tile-size, var(--ca-space-10));
      height: var(--ca-kpi-tile-size, var(--ca-space-10));
      margin-top: 0;
      border-radius: var(--ca-radius-md);
      color: var(--ca-kpi-tile-fg, var(--ca-kpi-tile-tone));
      background: var(--ca-kpi-tile-bg, color-mix(in oklab, var(--ca-kpi-tile-tone) 14%, transparent));
    }
    .ca-kpi__inner[data-tone='success'] .ca-kpi__icon { --ca-kpi-tile-tone: var(--ca-semantic-success); }
    .ca-kpi__inner[data-tone='warning'] .ca-kpi__icon { --ca-kpi-tile-tone: var(--ca-semantic-warning); }
    .ca-kpi__inner[data-tone='error'] .ca-kpi__icon { --ca-kpi-tile-tone: var(--ca-semantic-error); }
    .ca-kpi__inner[data-tone^='cat-'] .ca-kpi__icon { --ca-kpi-tile-tone: var(--ca-cat); --ca-kpi-tile-fg: var(--ca-cat-text); color: var(--ca-cat-text); }
}
</style>
