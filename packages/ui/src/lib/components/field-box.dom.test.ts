import { describe, expect, it } from "bun:test";
import { render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import Combobox from "./Combobox/Combobox.svelte";
import DateField from "./Date/DateField.svelte";
import NumberField from "./NumberField/NumberField.svelte";
import Select from "./Select/Select.svelte";
import TextArea from "./TextArea/TextArea.svelte";
import TextField from "./TextField/TextField.svelte";

const fields = { TextField, TextArea, NumberField, Select, Combobox, DateField };

describe("every field tells its box what state it is in (#2414)", () => {
	for (const [name, Field] of Object.entries(fields))
		it(name, () => {
			const box = (props: object) => {
				const { container } = render(Field as any, { label: "Seats", options: [], ...props });
				return container.querySelector("[data-ca-field-ring]")!.getAttribute("data-ca-field-ring");
			};
			expect(box({})).toBe("");
			expect(box({ error: "Required" })).toBe("error");
			expect(box({ disabled: true })).toBe("disabled");
			// Nothing to correct in a field nobody can change.
			expect(box({ error: "Required", disabled: true })).toBe("disabled");
		});

	it("a read-only text field is not drawn as an editable one", () => {
		for (const Field of [TextField, TextArea]) {
			const { container } = render(Field as any, { label: "Plan", readonly: true });
			expect(
				container.querySelector("[data-ca-field-ring]")!.getAttribute("data-ca-field-ring")
			).toBe("readonly");
		}
	});
});
