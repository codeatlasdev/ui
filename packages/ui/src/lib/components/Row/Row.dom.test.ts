import { afterEach, beforeEach, describe, expect, it, type Mock, spyOn } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Row from "./Row.svelte";

let warn: Mock<typeof console.warn>;
beforeEach(() => {
	warn = spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());

const look = (props: object) => {
	const el = render(Row, props as never).container.querySelector(".ca-row") as HTMLElement;
	return `${el.className} ${JSON.stringify(el.dataset)} ${el.getAttribute("style") ?? ""}`;
};

describe("Row and the names of Flex (#2520)", () => {
	it.each(["between", "around", "evenly"])("justify=%s is what the CSS name is", (name) => {
		expect(look({ justify: name })).toBe(look({ justify: `space-${name}` }));
		expect(look({ justify: name })).not.toBe(look({}));
	});

	it("says a value it does not know, and which there are", () => {
		look({ justify: "spread" });
		const said = warn.mock.calls.map((c) => String(c[0])).find((m) => m.includes("spread"));
		expect(said).toContain("between");
	});
});
