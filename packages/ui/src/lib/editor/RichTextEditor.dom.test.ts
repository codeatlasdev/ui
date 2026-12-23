import { describe, expect, it } from "bun:test";
import { stubPopoverApi } from "../../../tests/_helpers/dom-layer/popover.ts";
import {
	byRole,
	checkA11y,
	click,
	render,
	until,
} from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import RichTextEditor from "./RichTextEditor.svelte";

stubPopoverApi();

const engine = () =>
	Promise.all([import("lexical"), import("@lexical/rich-text"), import("@lexical/history")]);

// #2321: the saved strikethrough is drawn, and the toolbar offers it.
describe("RichTextEditor strikethrough (#2321)", () => {
	it("loads struck text of either dialect, with a Strikethrough toggle", async () => {
		for (const [dialect, value] of [
			["markdown", "~~gone~~"],
			["chat", "~gone~"],
		]) {
			const { container } = render(RichTextEditor, {
				label: "Message",
				value,
				dialect,
				engine,
			} as never);
			const field = byRole(container, "textbox", { name: "Message" });
			await until(() => field.querySelector(".ca-x-rte-strike")?.textContent === "gone");
			const toggle = byRole(container, "button", { name: "Strikethrough" });
			await click(toggle);
			expect(await checkA11y(container)).toHaveNoViolations();
		}
	});
});
