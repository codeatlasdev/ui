<script lang="ts">
  import { untrack } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { reducedMotion } from '../stores/reduced-motion.svelte.js';
  import { useLocale } from '../i18n/state.svelte.js';
  import { countTo, decimalsOf, formatCount } from '../utils/count.js';
  import type { CountFormat } from '../utils/count.js';
  import { liveFlash } from './flash.js';

  /** Other attributes go to the `<span>`. */
  interface Props extends Omit<HTMLAttributes<HTMLSpanElement>, 'class' | 'children'> {
    /** The number to show. A new value counts from the one on screen. */
    value: number;
    /**
     * Where the first count starts. Without it the first render shows `value` as is; with it (`from={0}`) the
     * number counts up on mount. The server always renders `value`.
     */
    from?: number;
    /** Count time in ms (ease-out cubic). Default 700. */
    duration?: number;
    /**
     * How the number is written, in the app's locale: `'number'` (grouping), `'currency'` (see `currency`),
     * `'percent'` (the value is in percent points), or a function that writes it yourself.
     */
    format?: CountFormat | ((n: number) => string);
    /** ISO 4217 code for `format="currency"`. Default `'BRL'`. */
    currency?: string;
    /** Flash the number for 1.2 s when `value` changes (the `liveFlash` action). Default false. */
    flash?: boolean;
    class?: string;
  }

  let { value, from, duration = 700, format, currency, flash = false, class: className = '', ...rest }: Props = $props();

  const locale = useLocale();
  const decimals = $derived(decimalsOf(value));
  const write = (n: number, exact: boolean) =>
    typeof format === 'function' ? format(n) : formatCount(n, locale(), format, currency, decimals, exact);
  const shown = $derived(write(value, true));

  // `tween` is the number on screen while a change counts, null the rest of the time. Under reduced
  // motion, or when nothing moves, the final value is written at once.
  let tween = $state<number | null>(null);
  let last: number | undefined;
  $effect(() => reducedMotion.init());
  $effect(() => {
    const to = value;
    const start = untrack(() => tween) ?? last ?? from;
    last = to;
    if (start === undefined || start === to || reducedMotion.value) {
      tween = null;
      return;
    }
    return countTo(start, to, duration, (n) => (tween = n), () => (tween = null));
  });
</script>

<span {...rest} class="ca-animated-number {className}" use:liveFlash={flash ? value : undefined}>
  {#if tween !== null}<span aria-hidden="true">{write(tween, false)}</span><span class="ca-sr-only">{shown}</span>{:else}{shown}{/if}
</span>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-animated-number {
      font-variant-numeric: tabular-nums;
    }
}
</style>
