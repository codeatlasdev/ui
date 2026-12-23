import { describe, expect, it } from "bun:test";
import { createRawSnippet, flushSync } from "svelte";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Dialog from "./Dialog.svelte";

const children = createRawSnippet(() => ({ render: () => '<input aria-label="Name" />' }));
const actions = createRawSnippet(() => ({ render: () => "<button>Save</button>" }));
// Open layers move to <body>.
const $ = <E extends Element = HTMLElement>(selector: string) =>
	document.body.querySelector<E>(selector);
describe('Dialog mobile="sheet" (#2497)', () => {
	it("is the same dialog, marked as a sheet, with its own names", async () => {
		render(Dialog, {
			open: true,
			mobile: "sheet",
			"aria-labelledby": "own",
			"aria-describedby": "why",
			children: createRawSnippet(() => ({
				render: () => '<div><h3 id="own">New contact</h3><p id="why">Required</p></div>',
			})),
			actions,
		});
		const dialog = $("dialog")!;
		expect(dialog.classList.contains("ca-dialog")).toBe(true);
		expect(dialog.getAttribute("data-mobile")).toBe("sheet");
		expect(dialog.getAttribute("aria-labelledby")).toBe("own");
		expect(dialog.getAttribute("aria-describedby")).toBe("why");
		expect($(".ca-dialog__actions button")).not.toBeNull();
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});

	it("is not marked by default", () => {
		render(Dialog, { open: true, title: "x", children });
		expect($("dialog")!.hasAttribute("data-mobile")).toBe(false);
	});
});
