import { describe, expect, it } from "bun:test";
import {
	byRole,
	checkA11y,
	click,
	fill,
	press,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./SearchField.test.svelte";

const box = (root: HTMLElement) => root.querySelector<HTMLInputElement>("input[type='search']");
const key = (k: string, target: EventTarget = document.body) =>
	target.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));

describe("SearchField expandable (#1830)", () => {
	it("is a button until opened; an empty box closes back to it on Escape", async () => {
		const { container } = render(Harness);
		expect(box(container)).toBeNull();
		const button = byRole(container, "button", { name: "Search" });
		expect(button.getAttribute("aria-keyshortcuts")).toBe("/");
		expect(await checkA11y(container)).toHaveNoViolations();
		await click(button);
		const input = await until(() => box(container));
		await until(() => document.activeElement === input || null);
		await fill(input, "acme");
		await press(input, "Escape");
		expect(input.value).toBe("");
		await press(input, "Escape");
		const back = await until(() => container.querySelector<HTMLElement>(".ca-search__open"));
		expect(document.activeElement).toBe(back);
	});

	it("opens on its shortcut, but not while the person types elsewhere", async () => {
		const { container } = render(Harness);
		const note = container.querySelector("input[aria-label='Note']") as HTMLInputElement;
		note.focus();
		key("/", note);
		expect(box(container)).toBeNull();
		note.blur();
		key("/");
		const input = await until(() => box(container));
		await until(() => document.activeElement === input || null);
	});

	it("takes several shortcuts, and wins over the command palette of the page (#2229)", async () => {
		const modK = (target: EventTarget = document.body) =>
			target.dispatchEvent(
				new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true })
			);
		const { container } = render(Harness, { shortcut: ["/", "mod+k"], palette: true });
		const palette = () => container.querySelector("[data-testid='palette']")?.textContent;
		expect(byRole(container, "button", { name: "Search" }).getAttribute("aria-keyshortcuts")).toBe(
			"/ Control+K"
		);
		// A combination is not typing: it answers from another field too.
		const note = container.querySelector("input[aria-label='Note']") as HTMLInputElement;
		note.focus();
		modK(note);
		const input = await until(() => box(container));
		await until(() => document.activeElement === input || null);
		expect(palette()).toBe("false");
		modK(input);
		expect(palette()).toBe("false");
		await press(input, "Escape");
		await until(() => container.querySelector(".ca-search__open"));
		key("/");
		await until(() => box(container));
	});

	it("leaves mod+k to the command palette when it does not bind it", async () => {
		const { container } = render(Harness, { palette: true });
		document.body.dispatchEvent(
			new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true })
		);
		await Promise.resolve();
		expect(container.querySelector("[data-testid='palette']")?.textContent).toBe("true");
		expect(box(container)).toBeNull();
	});

	it("stays open while it holds a query", async () => {
		const { container } = render(Harness, { value: "acme" });
		const input = box(container) as HTMLInputElement;
		expect(input.value).toBe("acme");
		input.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
		expect(box(container)).not.toBeNull();
	});
});
