import { beforeAll, describe, expect, it } from "bun:test";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Combobox from "./Combobox.svelte";

beforeAll(() => {
	const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
	proto.showPopover ??= () => {};
	proto.hidePopover ??= () => {};
});

const cities = [
	{ value: "sp", label: "São Paulo" },
	{ value: "rj", label: "Rio de Janeiro" },
];

// #1904: the trigger is named by its label then the value it shows, whether the label is visible or an aria-label.
describe("Combobox accessible name", () => {
	it("a visible label is followed by the value, like ariaLabel", async () => {
		const shown = render(Combobox, { label: "City", value: "sp", options: cities });
		expect(shown.getByRole("button", { name: "City São Paulo" })).toBeTruthy();
		expect(await checkA11y(shown.container)).toHaveNoViolations();
		shown.unmount();
		const named = render(Combobox, { ariaLabel: "City", value: "sp", options: cities });
		expect(named.getByRole("button", { name: "City São Paulo" })).toBeTruthy();
	});
});
