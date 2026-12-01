import { type CompactMoneyOptions, formatMoneyAxis } from "../utils/format.js";

/**
 * A chart axis formatter for amounts in minor units (cents): short at every size, no cents, so
 * `moneyAxis()(150000)` is `"R$ 1,5 mil"` and `0` is `"R$ 0"`. Pass it as `axisFormatter` of `LineChart` and
 * `BarChart`; keep the exact amount in `valueFormatter` (the tooltip).
 *
 *   <LineChart axisFormatter={moneyAxis()} valueFormatter={(c) => centsToDisplay(c)} … />
 */
export function moneyAxis(options: CompactMoneyOptions = {}): (cents: number) => string {
	return (cents) => formatMoneyAxis(cents, options);
}
