import { useLocale } from "../../i18n/state.svelte.js";
import { numberWriter } from "../../utils/format.js";
import { useChartScope } from "../tokens.js";
import type { ChartSelection, ReferenceLine } from "../types.js";
import { build, type Cartesian } from "./cartesian.js";
import { useReferenceLines } from "./reference-lines.js";
import { selection } from "./selection.js";

type Props = Cartesian & {
	referenceLines?: ReferenceLine[];
	onselect?: (s: ChartSelection) => void;
};

/**
 * Call during init. The returned function gives everything `ChartCanvas` needs for a cartesian chart; tokens
 * come from the theme island the chart sits in (the page when there is none).
 */
export function useCartesian() {
	const locale = useLocale();
	const scope = useChartScope();
	const reference = useReferenceLines();
	return (c: Props) => {
		const { option, gradient, notes } = reference(build(c, locale, scope.el), c.referenceLines);
		const props = { option, gradientSeries: gradient, notes };
		if (!c.onselect) return props;
		const write = (s: Cartesian["series"][number]): ((v: number, i: number) => string) => {
			if (s.rowFormat) return s.rowFormat;
			const format =
				s.format ??
				(s.axis === "right" ? c.rightValueFormatter : c.valueFormatter) ??
				numberWriter(locale);
			// One argument: `formatCurrency` would read an index as its currency.
			return (v) => format(v);
		};
		return { ...props, ...selection(option, c.series, c.categories, write, c.onselect) };
	};
}
