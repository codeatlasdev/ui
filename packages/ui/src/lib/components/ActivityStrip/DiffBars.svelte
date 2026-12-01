<script lang="ts" module>
  export interface DiffBarsItem {
    label: string;
    /** Above the axis when positive, below when negative. */
    value: number;
  }
</script>

<script lang="ts">
  /**
   * DiffBars: gains above the axis, losses below it, one column per period, on one shared scale. An
   * ActivityStrip whose two sides are the sign of the value: success colour up, error colour down, both solid.
   * Everything else (keys, pointer, summary, states) is the strip's.
   *
   *   <DiffBars label="Profit by month" data={[{ label: 'Jan', value: 8 }, { label: 'Feb', value: -4 }]} />
   */
  import type { HTMLAttributes } from 'svelte/elements';
  import { activityStrip } from '../../i18n/groups/activityStrip.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import ActivityStrip from './ActivityStrip.svelte';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
    data: DiffBarsItem[];
    /** Accessible name of the chart. Default: "Activity". */
    label?: string;
    /** Name of a gain in the value text and the summary. Default: "Positive". */
    aLabel?: string;
    /** Name of a loss. Default: "Negative". */
    bLabel?: string;
    /** Columns (by index) that get their label under the axis. */
    ticks?: number[];
    /** How a value is written. Default: the locale's number format. */
    format?: (value: number) => string;
    /** A fixed CSS height. Default: the parent's height. */
    height?: string;
    loading?: boolean;
    empty?: boolean;
    emptyLabel?: string;
    class?: string;
  }

  let { data, aLabel, bLabel, class: className = '', ...rest }: Props = $props();
  const msg = useMessages(activityStrip);
  const items = $derived(data.map((d) => ({ label: d.label, a: Math.max(d.value, 0), b: Math.max(-d.value, 0) })));
</script>

<ActivityStrip
  {...rest}
  data={items}
  aLabel={aLabel ?? msg().activityStrip.gain}
  bLabel={bLabel ?? msg().activityStrip.loss}
  class="ca-diff-bars {className}"
/>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    :global(.ca-diff-bars) {
      --ca-strip-a: var(--ca-semantic-success);
      --ca-strip-b: var(--ca-semantic-error);
      --ca-strip-b-opacity: 1;
    }
}
</style>
