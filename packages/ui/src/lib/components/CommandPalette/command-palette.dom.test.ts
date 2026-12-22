import { describe, expect, it } from "bun:test";
import {
	allByRole,
	checkA11y,
	click,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import CommandPalette from "./CommandPalette.svelte";

const options = () => allByRole(document.body, "option");

describe("CommandPalette rows", () => {
	it("shows the shortcut in words and keys, and marks a danger command (#2348)", async () => {
		let ran = 0;
		render(CommandPalette, {
			open: true,
			modules: [],
			onNavigate: () => {},
			commands: [
				{
					id: "d",
					label: "Delete record",
					shortcut: "mod+backspace",
					tone: "danger",
					run: () => ran++,
				},
			],
		});
		const [row] = await until(() => (options().length ? options() : null));
		expect(row.querySelector("kbd [aria-hidden]")?.textContent).toMatch(/Ctrl\+Backspace|⌘⌫/);
		expect(row.querySelector("kbd .ca-sr-only")?.textContent).toMatch(/Backspace/);
		expect(row.classList.contains("ca-cmd-item--danger")).toBe(true);
		expect(await checkA11y(document.body)).toHaveNoViolations();
		await click(row);
		expect(ran).toBe(1);
	});
});
