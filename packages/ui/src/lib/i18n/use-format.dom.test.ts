import { afterEach, describe, expect, it } from "bun:test";
import { flushSync } from "svelte";
import { render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import { setLocale } from "./index.js";
import Reader from "./use-format-reader.test.svelte";
import Provided from "./use-format.test.svelte";

const words = (el: Element) => el.textContent?.replace(/\s/g, " ").trim();
const PT = "28 de nov. de 2026 | R$ 1.240,00 | 1.234,5 | 12,5%";
const EN = "Nov 28, 2026 | R$1,240.00 | 1,234.5 | 12.5%";

afterEach(() => setLocale("en"));

describe("useFormat (#2278)", () => {
	it("writes values in the language of the provider", () => {
		expect(words(render(Provided, { locale: "pt-BR" }).container)).toBe(PT);
		expect(words(render(Provided, { locale: "en" }).container)).toBe(EN);
	});

	it("follows setLocale in an app with no provider", () => {
		const { container } = render(Reader, {});
		expect(words(container)).toBe(EN);
		flushSync(() => setLocale("pt-BR"));
		expect(words(container)).toBe(PT);
	});
});
