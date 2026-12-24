/** Reads a stylesheet for `:hover` rules that win over the selected look of the same element. */

/** What marks the chosen one of a set. */
const SELECTED =
	/\[data-state=['"]?(?:active|checked|on)['"]?\]|\[aria-(?:selected|checked|pressed|current)[^\]]*\]|\[data-(?:selected|active|on|current)[^\]]*\]|--(?:active|selected|on|current)\b/;
const PAINT = /^(?:background(?:-color)?|color|box-shadow|border-color)$/;
const NESTED = String.raw`((?:[^()]|\([^()]*\))*)`;

const bare = (s: string) =>
	s.replace(new RegExp(String.raw`:global\(${NESTED}\)`, "g"), "$1").trim();
/** The part of a selector that names the painted element. */
const subject = (s: string) => s.split(/[\s>+~]+(?![^([]*[)\]])/).at(-1) ?? "";
const block = (s: string) => subject(s).match(/\.(ca-[\w-]*?)(?=--|[^\w-]|$)/)?.[1];

function specificity(selector: string): number {
	let own = 0;
	const rest = selector
		.replace(new RegExp(String.raw`:where\(${NESTED}\)`, "g"), "")
		.replace(new RegExp(String.raw`:(?:not|is|has)\(${NESTED}\)`, "g"), (_, inner: string) => {
			own += Math.max(...inner.split(",").map(specificity));
			return "";
		});
	const count = (re: RegExp) => rest.match(re)?.length ?? 0;
	return (
		own + count(/\.[\w-]+|\[[^\]]+\]|(?<!:):(?!:)[\w-]+/g) * 100 + count(/(?:^|[\s>+~])[a-z]|::/g)
	);
}

interface Painted {
	selector: string;
	prop: string;
	value: string;
	order: number;
}

/** Every painted declaration outside `@media` (a hover inside `(hover: hover)` never sticks). */
function painted(css: string): Painted[] {
	const out: Painted[] = [];
	const text = css
		.replace(/\/\*[\s\S]*?\*\//g, "")
		.replace(/@media[^{]*\{(?:[^{}]|\{[^{}]*\})*\}/g, "");
	for (const [order, rule] of [...text.matchAll(/([^{};]+)\{([^{}]*)\}/g)].entries())
		for (const selector of rule[1].split(/,(?![^(]*\))/).map(bare))
			for (const line of rule[2].split(";")) {
				const [prop, ...value] = line.split(":");
				if (PAINT.test(prop.trim()))
					out.push({
						selector,
						prop: prop.trim().replace("background-color", "background"),
						value: value.join(":").trim(),
						order,
					});
			}
	return out;
}

export function hoverOverSelected(css: string): string[] {
	const all = painted(css);
	const selected = all.filter(
		(r) => SELECTED.test(subject(r.selector)) && !/:hover|::/.test(r.selector)
	);
	const found = new Set<string>();
	for (const h of all) {
		const on = subject(h.selector);
		if (!on.includes(":hover") || SELECTED.test(on) || on.includes("::")) continue;
		// A rule for the selected one under the pointer settles it, or the same rule giving both one look.
		const settled = all.some(
			(r) =>
				r.prop === h.prop &&
				(r.selector.includes(":hover") || r.order === h.order) &&
				SELECTED.test(subject(r.selector)) &&
				block(r.selector) === block(h.selector)
		);
		for (const s of settled ? [] : selected) {
			if (
				s.prop !== h.prop ||
				s.value === h.value ||
				!block(h.selector) ||
				block(s.selector) !== block(h.selector)
			)
				continue;
			const [a, b] = [specificity(h.selector), specificity(s.selector)];
			if (a > b || (a === b && h.order > s.order))
				found.add(`${h.selector} paints ${h.prop} over ${s.selector}`);
		}
	}
	return [...found];
}
