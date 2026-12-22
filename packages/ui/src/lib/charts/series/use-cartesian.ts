import { useLocale } from "../../i18n/state.svelte.js";
import { useChartScope } from "../tokens.js";
import type { ReferenceLine } from "../types.js";
import { build, type Cartesian } from "./cartesian.js";
import { useReferenceLines } from "./reference-lines.js";

/**
 * Call during init. The returned function gives everything `ChartCanvas` needs for a cartesian chart; tokens
 * come from the theme island the chart sits in (the page when there is none).
 */
export function useCartesian() {
	const locale = useLocale();
	const scope = useChartScope();
	const reference = useReferenceLines();
	return (c: Cartesian & { referenceLines?: ReferenceLine[] }) =>
		reference(build(c, locale, scope.el), c.referenceLines);
}
