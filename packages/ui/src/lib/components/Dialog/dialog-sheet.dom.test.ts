import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { createRawSnippet, flushSync } from "svelte";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Dialog from "./Dialog.svelte";

const children = createRawSnippet(() => ({ render: () => '<input aria-label="Name" />' }));
const actions = createRawSnippet(() => ({ render: () => "<button>Save</button>" }));
const media = spyOn(window, "matchMedia");
// Open layers move to <body>.
const $ = <E extends Element = HTMLElement>(selector: string) =>
	document.body.querySelector<E>(selector);
const button = (name: RegExp) =>
	[...document.body.querySelectorAll("button")].find((b) =>
		name.test(b.getAttribute("aria-label") ?? b.textContent ?? "")
	)!;
const phone = (matches: boolean) =>
	media.mockImplementation(
		(query) => ({ matches, media: query, addEventListener() {}, removeEventListener() {} }) as never
	);

describe('Dialog mobile="sheet" (#2497)', () => {
	afterEach(() => media.mockReset());

	it("is a bottom sheet on a phone, with the actions in its footer", async () => {
		phone(true);
		const seen: boolean[] = [];
		render(Dialog, {
			open: true,
			title: "New contact",
			mobile: "sheet",
			children,
			actions,
			onOpenChange: (open: boolean) => seen.push(open),
		});
		expect($(".ca-sheet")).not.toBeNull();
		expect(button(/Save/).closest(".ca-sheet__footer")).not.toBeNull();
		expect(await checkA11y(document.body)).toHaveNoViolations();
		button(/close/i).click();
		flushSync();
		expect(seen).toEqual([false]);
	});

	it("stays a dialog on a wide screen", () => {
		phone(false);
		render(Dialog, { open: true, title: "x", mobile: "sheet", children });
		expect($(".ca-sheet")).toBeNull();
		expect($(".ca-dialog")).not.toBeNull();
	});

	it("keeps what was typed when the screen rotates while open", async () => {
		phone(true);
		const view = render(Dialog, { open: true, title: "x", mobile: "sheet", children });
		const input = $("input");
		phone(false);
		await view.rerender({ title: "y" });
		expect($("input")).toBe(input);
		expect(input).not.toBeNull();
	});
});
