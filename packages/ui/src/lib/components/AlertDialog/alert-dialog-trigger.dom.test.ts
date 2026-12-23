import { describe, expect, it } from "bun:test";
import {
	checkA11y,
	click,
	fill,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./alert-dialog-trigger.test.svelte";

// Open layers move to <body>.
const button = (name: string) =>
	[...document.body.querySelectorAll("button")].find((b) => b.textContent?.trim() === name)!;

describe("AlertDialog trigger and typeToConfirm (#2646)", () => {
	it("opens from its trigger without clicking the row around it", async () => {
		let rows = 0;
		let confirmed = 0;
		render(Harness, { onrow: () => rows++, onconfirm: () => void confirmed++ });
		expect(document.body.querySelector("dialog")).toBeNull();
		await click(button("Remove"));
		expect(document.body.querySelector("dialog")).not.toBeNull();
		expect(rows).toBe(0);
		await click(button("Delete"));
		expect(confirmed).toBe(1);
	});

	it("keeps Confirm off until the text matches, and starts empty again", async () => {
		render(Harness, { onrow: () => {}, onconfirm: () => {}, typeToConfirm: "Press 4" });
		await click(button("Remove"));
		const input = () => document.body.querySelector("input")!;
		expect(button("Delete").disabled).toBe(true);
		await fill(input(), "Press");
		expect(button("Delete").disabled).toBe(true);
		await fill(input(), "Press 4");
		expect(button("Delete").disabled).toBe(false);
		expect(await checkA11y(document.body)).toHaveNoViolations();
		await click(button("Cancel"));
		await click(button("Remove"));
		expect(input().value).toBe("");
	});

	it("keeps the caller's id, and the trigger controls it", async () => {
		render(Harness, { onrow: () => {}, onconfirm: () => {} });
		await click(button("Remove"));
		expect(document.body.querySelector("dialog")?.id).toBe("remove-machine");
		expect(button("Remove").getAttribute("aria-controls")).toBe("remove-machine");
	});
});
