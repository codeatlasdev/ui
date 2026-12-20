import { describe, expect, it } from "bun:test";
import type { Component } from "svelte";
import { render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import CepField from "./CepField.svelte";
import MaskedField from "./MaskedField.svelte";
import MoneyInput from "./MoneyInput.svelte";
import PhoneField from "./PhoneField.svelte";

// #1826: a dialog focuses its `[autofocus]` field on open; the Brazilian fields take `autofocus` like TextField.
describe("form fields take autofocus", () => {
	const fields: [string, Component<any>][] = [
		["PhoneField", PhoneField],
		["MaskedField", MaskedField],
		["CepField", CepField],
		["MoneyInput", MoneyInput],
	];
	for (const [name, C] of fields) {
		it(`${name}: autofocus reaches the input`, () => {
			const mask = name === "MaskedField" ? { mask: (raw: string) => raw } : {};
			const screen = render(C, { label: "Field", id: `f-${name}`, autofocus: true, ...mask });
			expect(screen.container.querySelector(`#f-${name}`)?.hasAttribute("autofocus")).toBe(true);
		});
	}
});
