import { afterEach, describe, expect, it } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { setLocale } from "../../i18n/state.svelte.js";
import Stat from "./Stat.svelte";

afterEach(() => setLocale("en"));
const trend = (value: number) =>
	render(Stat, { label: "Receita", value: 10, trend: value })
		.container.querySelector(".ca-stat__trend")
		?.textContent?.trim();

describe("Stat trend (#2237)", () => {
	it("writes the change in the reader's locale", () => {
		expect(trend(12.4)).toBe("↑+12.4%");
		setLocale("pt-BR");
		expect(trend(12.4)).toBe("↑+12,4%");
		expect(trend(-2)).toBe("↓-2,0%");
		expect(trend(0)).toBe("0,0%");
	});
});
