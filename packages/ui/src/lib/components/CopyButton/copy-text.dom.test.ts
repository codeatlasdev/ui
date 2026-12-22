import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import {
	checkA11y,
	click,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { setLocale } from "../../i18n/state.svelte.js";
import CopyText from "./CopyText.svelte";
import InRow from "./CopyText.test.svelte";

const written: string[] = [];
const clipboard = spyOn(navigator.clipboard, "writeText").mockImplementation(async (text) => {
	written.push(text);
});
afterEach(() => {
	written.length = 0;
	clipboard.mockClear();
	setLocale("en");
});

describe("CopyText (#2236)", () => {
	it("shows the short form, copies the whole value and does not open its row", async () => {
		const onactivate = mock();
		const oncopy = mock();
		const { container, getByRole } = render(InRow, { onactivate, oncopy });
		const button = getByRole("button", {
			name: "Copy https://atla.bio/jeane-cardeno-reflexao",
		});
		expect(button.textContent?.trim()).toBe("atla.bio/jeane-cardeno-reflexao");
		expect(button.title).toBe("https://atla.bio/jeane-cardeno-reflexao");
		await click(button);
		await until(() => oncopy.mock.calls.length === 1);
		expect(written).toEqual(["https://atla.bio/jeane-cardeno-reflexao"]);
		expect(onactivate).not.toHaveBeenCalled();
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("names what is read when the value does not contain it", () => {
		setLocale("pt-BR");
		const { getByRole } = render(CopyText, { value: "cus_9f2", display: "Ana Souza" });
		expect(getByRole("button", { name: "Copiar Ana Souza, cus_9f2" })).toBeDefined();
	});
});
