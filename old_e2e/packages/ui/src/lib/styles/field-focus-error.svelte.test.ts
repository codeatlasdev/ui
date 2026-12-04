import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { settled } from "../../../tests/settled";
import Fields from "./FieldFocusError.test.svelte";

// #1349: one edge per control. A field in error keeps its error border when it takes focus, and focus
// shows by turning the halo on that same border from faint to solid: no second stroke of another
// colour (an outline around a red border), and never the plain error look while focused.

/** [name, control to focus, element that draws the edge] for every field with an error state. */
const FIELDS: [string, string, string][] = [
	["TextField", ".ca-tf input", ".ca-tf__wrap"],
	["TextArea", ".ca-ta textarea", ".ca-ta__wrap"],
	["NumberField", ".ca-nf input", ".ca-nf__wrap"],
	["Select", ".ca-sel__trigger", ".ca-sel__trigger"],
	["Combobox", ".ca-combobox__trigger", ".ca-combobox__trigger"],
	["DateField", ".ca-date [role='spinbutton']", ".ca-date__wrap"],
	["PinInput", ".ca-pin input", ".ca-pin__cell"],
];

const look = (el: Element) => {
	const cs = getComputedStyle(el);
	const outline = cs.outlineStyle === "none" ? "none" : `${cs.outlineWidth} ${cs.outlineColor}`;
	return { border: cs.borderTopColor, shadow: cs.boxShadow, outline };
};

describe("field focus in error (#1349)", () => {
	it("shows focus on the error border, with no second edge", async () => {
		const screen = await render(Fields);
		const root = screen.container;
		const failures: string[] = [];
		for (const [name, control, edge] of FIELDS) {
			const target = root.querySelector(control) as HTMLElement;
			const box = root.querySelector(edge) as HTMLElement;
			expect(target, name).not.toBeNull();
			await settled();
			const idle = look(box);
			// Keyboard focus, as a person correcting the field arrives at it.
			target.focus();
			await userEvent.keyboard("{Shift>}{Tab}{/Shift}{Tab}");
			await settled();
			const focused = look(box);
			if (focused.border !== idle.border) failures.push(`${name}: the error border changed colour`);
			if (focused.shadow === idle.shadow)
				failures.push(`${name}: focus looks exactly like the error`);
			if (focused.outline !== "none") failures.push(`${name}: a second edge (${focused.outline})`);
			if (target !== box && look(target).outline !== "none")
				failures.push(`${name}: outline on the inner control`);
			target.blur();
		}
		expect(failures).toEqual([]);
	});

	it("draws the field focus without the JS focused class (WebKit drops it after submit)", async () => {
		const screen = await render(Fields, { error: "" });
		const input = screen.container.querySelector(".ca-tf input") as HTMLInputElement;
		const wrap = screen.container.querySelector(".ca-tf__wrap") as HTMLElement;
		await settled();
		const idle = look(wrap).shadow;
		input.focus();
		// Let Svelte apply the class first, then drop it as WebKit's stale state does.
		await settled();
		wrap.classList.remove("ca-tf__wrap--focused");
		await settled();
		expect(wrap.classList.contains("ca-tf__wrap--focused")).toBe(false);
		expect(look(wrap).shadow).not.toBe(idle);
	});
});
