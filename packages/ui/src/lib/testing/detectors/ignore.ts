/**
 * `data-ca-audit-ignore="<rule>[, <rule>]: <reason>"` (#2191): an exception written where it lives, honoured by every
 * detector (`detect`, `detectPage`, `detectCraft`, `detectOptIn`, the measures of emptiness), the audit and the dev
 * overlay. It covers the element, what is inside it, and a finding on another element whose message names it (the text a
 * floating button covers). `overlap` stands for every rule about one thing over another. A finding of the whole page
 * (`dead-area`) is excused on `<html>`, `<body>` or `<main>`.
 *
 * Without a reason the attribute does nothing, and the finding says so. What was dropped is kept in
 * `window.__caIgnored`, so a report can count it.
 */
import type { Finding } from "../detectors.js";
import type { runnerFor } from "./runner.js";

/** A finding dropped by the attribute, with the reason it gives. */
export type IgnoredFinding = Pick<Finding, "detector" | "rule" | "selector" | "message"> & {
	reason: string;
};

type Named = Pick<Finding, "detector" | "rule" | "selector" | "message">;

/** The reason that excuses each finding, `""` when an attribute names its rule and gives none, `null` for the others. */
function reasonsInPage(found: Named[]): (string | null)[] {
	const w = window as unknown as {
		__caSel: (e: Element) => string;
		__caIgnored?: IgnoredFinding[];
	};
	const OVERLAP = /overlap|painted-over|obscured|covered/;
	const marks = [...document.querySelectorAll("[data-ca-audit-ignore]")].map((el) => {
		const text = el.getAttribute("data-ca-audit-ignore") ?? "";
		const at = text.indexOf(":");
		const rules = (at < 0 ? text : text.slice(0, at)).split(",").map((r) => r.trim());
		return { el, sel: w.__caSel(el), rules, reason: at < 0 ? "" : text.slice(at + 1).trim() };
	});
	const log = (w.__caIgnored ??= []);
	return found.map((f) => {
		const el = f.selector ? document.querySelector(f.selector) : null;
		const mark = marks.find(
			(m) =>
				m.rules.some(
					(r) => r === f.detector || r === f.rule || (r === "overlap" && OVERLAP.test(f.detector))
				) && (el ? m.el.contains(el) || f.message.includes(m.sel) : m.el.matches("html,body,main"))
		);
		if (mark?.reason && !log.some((i) => i.selector === f.selector && i.detector === f.detector))
			log.push({ ...f, reason: mark.reason });
		return mark ? mark.reason : null;
	});
}

/** The findings no attribute excuses. */
export async function dropIgnored(
	run: ReturnType<typeof runnerFor>,
	found: Finding[]
): Promise<Finding[]> {
	const named = found.map(({ detector, rule, selector, message }) => ({
		detector,
		message,
		...(rule ? { rule } : {}),
		...(selector ? { selector } : {}),
	}));
	const reasons = await run(reasonsInPage, named);
	return found
		.filter((_, i) => !reasons[i])
		.map((f) =>
			reasons[found.indexOf(f)] === ""
				? {
						...f,
						message: `${f.message} (its data-ca-audit-ignore gives no reason: write "${f.rule ?? f.detector}: why")`,
					}
				: f
		);
}
