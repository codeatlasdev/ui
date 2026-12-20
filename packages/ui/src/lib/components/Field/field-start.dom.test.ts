import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import type { Component } from "svelte";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Combobox from "../Combobox/Combobox.svelte";
import DateField from "../Date/DateField.svelte";
import NumberField from "../NumberField/NumberField.svelte";
import Select from "../Select/Select.svelte";
import TextArea from "../TextArea/TextArea.svelte";
import TextField from "../TextField/TextField.svelte";
import Field from "./Field.svelte";

// #1893: a field reads as a unit. Its label, hint and error align to the field's start, not to the
// `text-align: center` of a hero or a card around it. base.css holds the rule; it has no @layer block
// of its own (core.css layers it on import), so happy-dom applies it as written.
const base = readFileSync(new URL("../../styles/base.css", import.meta.url), "utf8");
let sheet: HTMLStyleElement;
beforeAll(() => {
	sheet = document.head.appendChild(document.createElement("style"));
	sheet.textContent = base;
	const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
	proto.showPopover ??= () => {};
	proto.hidePopover ??= () => {};
});
afterAll(() => sheet.remove());

const options = [{ value: "a", label: "Alpha" }];
const fields: [string, Component<any>, Record<string, unknown>][] = [
	["TextField", TextField, {}],
	["TextArea", TextArea, {}],
	["NumberField", NumberField, {}],
	["Select", Select, { options }],
	["Combobox", Combobox, { options }],
	["DateField", DateField, {}],
	["Field", Field, { id: "f", children: () => {} }],
];

describe("field text alignment inside a centered parent", () => {
	for (const [name, C, props] of fields) {
		it(`${name}: label and error start at the field's edge`, () => {
			const screen = render(C, { label: "Email", error: "Required", ...props });
			screen.container.style.textAlign = "center";
			const label = screen.container.querySelector("label, .ca-date__label") as HTMLElement;
			const error = screen.getByText("Required");
			expect([getComputedStyle(label).textAlign, getComputedStyle(error).textAlign]).toEqual([
				"start",
				"start",
			]);
		});
	}
});
