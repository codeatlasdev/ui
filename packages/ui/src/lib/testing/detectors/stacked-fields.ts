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
				!el.closest(
					"form,fieldset,dialog,[role=dialog],[role=form],[popover],.ca-form-section,.ca-app-form"
				) && w.__caSeen(el)
		)
		.map((el) => ({ el, r: el.getBoundingClientRect() }))
		.filter(({ r }) => r.height > 0 && r.width > page * 0.6)
		.sort((a, b) => a.r.top - b.r.top);
	// Each stack is a run of fields one under the other, with no more than a label between them.
	const stacks: (typeof fields)[] = [];
	for (const field of fields) {
		const stack = stacks.at(-1);
		const gap = field.r.top - (stack?.at(-1)?.r.bottom ?? Number.NEGATIVE_INFINITY);
		if (stack && gap >= -1 && gap < 64) stack.push(field);
		else stacks.push([field]);
	}
	return stacks
		.filter((stack) => stack.length > 1)
		.map(([{ el, r }], i, all) => ({
			detector: "stacked-fields",
			severity: "warn",
			message: `${all[i].length} filters take ${all[i].length} lines`,
			rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
			selector: w.__caSel(el),
		}));
}
