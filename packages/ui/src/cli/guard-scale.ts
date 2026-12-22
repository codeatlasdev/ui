// The two checks of `ui-guard.ts` an app may widen in `ui-guard.config.json` (#2231): the widths its layout changes at,
// and how long its motion may last.
import { BREAKPOINTS } from "../lib/components/Layout/breakpoints.ts";

/** Where in the text a rule fired, and what it says. */
interface Hit {
	index: number;
	message: string;
}

/** The longest a transition or a finite animation lasts before it feels slow, unless the app declares its own. */
const MAX_MS = 300;

/**
 * `@media` widths off the scale: the library's steps and the app's (`breakpoints`). `max-width` sits 0.02px below a step
 * so both sides never match at the exact width (#916); next to a step of the app the whole pixel below it passes too.
 */
export function offBreakpoints(css: string, own: readonly number[] = []): Hit[] {
	const scale = [...Object.values(BREAKPOINTS), ...own].sort((a, b) => a - b);
	const passes = (side: string, w: number) =>
		side === "min"
			? scale.includes(w)
			: scale.some((s) => Math.abs(w - (s - 0.02)) < 0.001) || own.includes(w + 1);
	return [...css.matchAll(/@media[^{]*/g)].flatMap((q) =>
		[...q[0].matchAll(/\((max|min)-width:\s*([0-9.]+)px\)/g)].flatMap((m) => {
			const [, side, w] = m;
			if (passes(side, Number(w))) return [];
			const near = scale.reduce((a, b) =>
				Math.abs(b - Number(w)) < Math.abs(a - Number(w)) ? b : a
			);
			const fix = side === "max" ? `${near - 0.02}px` : `${near}px`;
			return {
				index: q.index + m.index,
				message: `@media ${side}-width ${w}px: use ${side}-width ${fix} (the ${scale.join(" / ")} scale, max-width 0.02px below), or @container`,
			};
		})
	);
}

/** #1003 R12: motion names what moves and stays short. An endless loader is fine. */
export function longMotion(css: string, max = MAX_MS): Hit[] {
	const out: Hit[] = [];
	for (const m of css.matchAll(
		/(?<![\w-])(transition(?:-property)?|transition-duration|animation(?:-duration)?)\s*:\s*([^;{}]+)/g
	)) {
		const [, prop, value] = m;
		const add = (message: string) =>
			out.push({ index: m.index, message: `${prop}: ${value.trim()}: ${message} (#1003)` });
		if (/^transition(?:-property)?$/.test(prop) && /(?:^|[\s,])all\b/.test(value)) {
			add("name the properties that move (opacity, transform…), not all");
			continue;
		}
		if (prop.startsWith("animation") && /\binfinite\b/.test(value)) continue;
		const slow = [...value.replace(/var\([^)]*\)/g, "").matchAll(/(?<![\w.-])(\d*\.?\d+)(ms|s)\b/g)]
			.map(([, n, u]) => Number(n) * (u === "s" ? 1000 : 1))
			.find((ms) => ms > max);
		if (slow === undefined) continue;
		add(
			max === MAX_MS
				? `${slow}ms is slow for a UI response; keep it at 300ms or less, or use the --ca-duration-* tokens`
				: `${slow}ms is over the ${max}ms this app declares (motion.maxDurationMs in ui-guard.config.json)`
		);
	}
	return out;
}
