import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { createRawSnippet } from "svelte";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import MobileHeader from "./MobileHeader.svelte";

// happy-dom applies no rule inside `@layer` or behind a scoped class: read the title rules of the source.
const source = readFileSync(new URL("./MobileHeader.svelte", import.meta.url), "utf8");
const plainRule = source.match(/\n {4}\.ca-mobile-header__title \{[^}]*\}/)?.[0] ?? "";
const customRule = source.match(/\n {4}\.ca-mobile-header__title--custom \{[^}]*\}/)?.[0] ?? "";
const word = "Benutzerkonto";
const titleSlot = createRawSnippet(() => ({ render: () => `<span>${word}</span>` }));
const trailing = createRawSnippet(() => ({ render: () => `<button type="button">A</button>` }));

// #2900: a custom title took a fixed flex basis, so the row never wrapped and a long word broke in the middle.
describe("MobileHeader custom title (#2900)", () => {
	it("gives a custom title the plain title's min-content basis so the row wraps", async () => {
		const tokens = readFileSync(new URL("../../styles/tokens.css", import.meta.url), "utf8");
		const sheet = document.createElement("style");
		sheet.textContent = `${tokens}\n${plainRule}\n${customRule}`;
		document.head.append(sheet);
		const plain = render(MobileHeader, { title: word, trailing });
		const custom = render(MobileHeader, { titleSlot, trailing });
		const plainTitle = plain.container.querySelector(".ca-mobile-header__title")!;
		const customTitle = custom.container.querySelector(".ca-mobile-header__title--custom")!;
		const plainBasis = getComputedStyle(plainTitle).flexBasis;
		expect(plainBasis).toBe("min-content");
		expect(getComputedStyle(customTitle).flex).toBe(getComputedStyle(plainTitle).flex);
		expect(getComputedStyle(customTitle).flexBasis).toBe(plainBasis);
		expect(getComputedStyle(customTitle).display).toBe("flex");
		plain.unmount();
		expect(await checkA11y(custom.container)).toHaveNoViolations();
		custom.unmount();
		sheet.remove();
	});
});
