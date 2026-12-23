/**
 * `stacked-fields` (#2609): on a wide screen, two or more loose fields, each as wide as most of the page, one under
 * the other: filters that fell out of their toolbar (a field is `width: 100%` by itself), pushing the list off the
 * screen. Forms, fieldsets, dialogs, sheets and popovers are meant to stack and are ignored.
 *
 * It runs in the page (`page.evaluate` sends only this function's source), so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";

export function craftInPage(): Finding[] {
	const w = window as unknown as {
		__caSel: (e: Element) => string;
		__caSeen: (e: Element) => boolean;
	};
	if (innerWidth < 900) return [];
	const page = document.documentElement.clientWidth || innerWidth;
	const fields = [
		...document.body.querySelectorAll(
			"input:not([type=hidden],[type=checkbox],[type=radio],[type=range],[type=file],[type=submit],[type=button]),select,[role=combobox],button[aria-haspopup=listbox]"
		),
	]
		.filter(
			(el) =>
				!el.closest("form,fieldset,dialog,[role=dialog],[role=form],[popover]") && w.__caSeen(el)
		)
		.map((el) => ({ el, r: el.getBoundingClientRect() }))
		.filter(({ r }) => r.height > 0 && r.width > page * 0.6)
		.sort((a, b) => a.r.top - b.r.top);
	const out: Finding[] = [];
	let run = fields.slice(0, 1);
	const report = () => {
		if (run.length < 2) return;
		const { el, r } = run[0]!;
		out.push({
			detector: "stacked-fields",
			severity: "warn",
			message: `${run.length} filters take ${run.length} lines. Put them in <Toolbar> or <FilterBar>, or in PageShell filters.`,
			rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
			selector: w.__caSel(el),
		});
	};
	for (const field of fields.slice(1)) {
		const last = run.at(-1)!;
		// Under it, with no more than a label between them.
		if (field.r.top >= last.r.bottom - 1 && field.r.top - last.r.bottom < 64) run.push(field);
		else {
			report();
			run = [field];
		}
	}
	report();
	return out;
}
