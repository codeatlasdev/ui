import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { q } from "../../../../tests/dom";
import Divider from "./Divider.svelte";

describe("Divider", () => {
	it("horizontal is a 1px-tall line; vertical is a 1px-wide line", async () => {
		const h = await render(Divider, { orientation: "horizontal" });
		const hb = q(h.container, ".ca-divider").getBoundingClientRect();
		expect(hb.height).toBe(1);
		expect(hb.width).toBeGreaterThan(1);
		const v = await render(Divider, { orientation: "vertical" });
		const vs = getComputedStyle(q(v.container, ".ca-divider"));
		expect(vs.width).toBe("1px");
		expect(vs.height).not.toBe("1px");
	});
});
