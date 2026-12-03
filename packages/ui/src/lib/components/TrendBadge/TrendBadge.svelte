<script lang="ts">
  /**
   * TrendBadge: a signed percentage change as a Badge pill. The tone follows which direction is good news:
   * `goodWhen="up"` (default: revenue, leads), `"down"` (churn, cost, latency) or `"neutral"` (no judgement).
   * A zero change is always neutral. The arrow is decorative; a screen reader hears "better" or "worse".
   *
   *   <TrendBadge value={-5} goodWhen="down" />   // green "↓-5%"
   */
  import type { ComponentProps } from 'svelte';
  import Badge from '../Badge/Badge.svelte';
  import { useLocale, useMessages } from '../../i18n/state.svelte.js';
  import { trendBadge } from '../../i18n/groups/trendBadge.js';
  import { formatNumber } from '../../utils/format.js';
  const t = useMessages(trendBadge);
  const locale = useLocale();

  interface Props extends Omit<ComponentProps<typeof Badge>, 'tone' | 'count' | 'dot' | 'color' | 'children' | 'max' | 'subtle'> {
    /** The change, in percent points (`-5` is "−5%"). */
    value: number;
    /** Which direction of `value` is good news. Default `'up'`. */
    goodWhen?: 'up' | 'down' | 'neutral';
    /** Text after the number. Default `'%'`; pass `''` for a bare number. */
    unit?: string;
    /** Translucent tint (default) or a solid fill. */
    subtle?: boolean;
  }

  let { value, goodWhen = 'up', unit = '%', subtle = true, class: className = '', ...rest }: Props = $props();

  const up = $derived(value > 0);
  const down = $derived(value < 0);
  const verdict = $derived(
    goodWhen === 'neutral' || value === 0 ? 'neutral' : up === (goodWhen === 'up') ? 'good' : 'bad'
  );
  const tone = $derived(verdict === 'good' ? 'success' : verdict === 'bad' ? 'danger' : 'neutral');
  const text = $derived(
    formatNumber(value, locale(), { maximumFractionDigits: 1, signDisplay: 'exceptZero' }) + unit
  );
</script>

<Badge {...rest} {tone} {subtle} class="ca-trend-badge {className}">
  {#if up || down}<span aria-hidden="true">{up ? '↑' : '↓'}</span>{/if}{text}{#if verdict !== 'neutral'}<span class="ca-sr-only">, {verdict === 'good' ? t().trendBadge.better : t().trendBadge.worse}</span>{/if}
</Badge>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* The digits never change width as the value moves. */
    :global(.ca-badge--inline.ca-trend-badge) { font-variant-numeric: tabular-nums; }
}
</style>
