import { describe, expect, it } from "bun:test";
import { render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import Combobox from "./Combobox/Combobox.svelte";
import NumberField from "./NumberField/NumberField.svelte";
import Select from "./Select/Select.svelte";
import TextArea from "./TextArea/TextArea.svelte";
import TextField from "./TextField/TextField.svelte";

describe("fields take size lg (#2501)", () => {
	for (const [name, component, block] of [
		["TextField", TextField, "ca-tf"],
		["TextArea", TextArea, "ca-ta"],
		["Select", Select, "ca-sel"],
		["NumberField", NumberField, "ca-nf"],
		["Combobox", Combobox, "ca-combobox"],
	] as const) {
		it(name, () => {
			const screen = render(
				component as never,
				{ label: "Email", options: [], size: "lg" } as never
			);
			expect(screen.container.querySelector(`.${block}--lg`)).not.toBeNull();
			const attrs = [...screen.container.querySelectorAll("input, textarea")];
			// `size` is ours: it must not reach the native control.
			expect(attrs.map((el) => el.getAttribute("size"))).not.toContain("lg");
		});
	}
});
