import { describe, expect, it, mock } from "bun:test";
import { flushSync } from "svelte";
import {
	checkA11y,
	click,
	queryByRole,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import SaveBar from "./SaveBar.svelte";

function chord(init: KeyboardEventInit = { ctrlKey: true }) {
	const e = new KeyboardEvent("keydown", { key: "s", bubbles: true, cancelable: true, ...init });
	document.body.dispatchEvent(e);
	flushSync();
	return e;
}

describe("SaveBar (#2490)", () => {
	it("is not there while clean and leaves Ctrl+S to the browser", () => {
		const onsave = mock();
		const { container } = render(SaveBar, { dirty: false, onsave });
		expect(queryByRole(container, "button", { name: "Save" })).toBeNull();
		expect(chord().defaultPrevented).toBe(false);
		expect(onsave).not.toHaveBeenCalled();
	});

	it("saves on Ctrl+S and ⌘S, and discards", async () => {
		const onsave = mock();
		const ondiscard = mock();
		const v = render(SaveBar, { dirty: true, onsave, ondiscard });
		expect(chord().defaultPrevented).toBe(true);
		chord({ metaKey: true });
		expect(onsave).toHaveBeenCalledTimes(2);
		await click(v.getByRole("button", { name: "Discard" }));
		expect(ondiscard).toHaveBeenCalledTimes(1);
		expect(await checkA11y(v.container)).toHaveNoViolations();
	});

	it("waits while saving, still keeping the browser dialog shut", async () => {
		const onsave = mock();
		const v = render(SaveBar, { dirty: true, saving: true, onsave, ondiscard: mock() });
		expect(chord().defaultPrevented).toBe(true);
		expect(onsave).not.toHaveBeenCalled();
		expect((v.getByRole("button", { name: "Discard" }) as HTMLButtonElement).disabled).toBe(true);
		expect(await checkA11y(v.container)).toHaveNoViolations();
	});

	it("announces why a save failed", async () => {
		const v = render(SaveBar, { dirty: true, error: "No connection", onsave: mock() });
		expect(v.getByRole("alert").textContent).toBe("No connection");
		expect(await checkA11y(v.container)).toHaveNoViolations();
	});
});
