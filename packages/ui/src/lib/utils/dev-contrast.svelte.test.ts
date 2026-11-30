import { createRawSnippet } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { settled } from "../../../tests/settled";
import Badge from "../components/Badge/Badge.svelte";
import { checkContrast } from "./dev-contrast.js";

// #829 (ADR 0003): in dev, a component that puts text on a colour warns once when the pair a theme gave it
// reads under WCAG AA, with both colours and the measured ratio. Alpha is composited over what is behind.
const host = document.createElement("div");
afterEach(() => {
	host.remove();
	document.documentElement.style.removeProperty("--ca-brand-fill");
	vi.restoreAllMocks();
});

describe("dev contrast warning (#829)", () => {
	it("measures text over its composited background", () => {
		host.innerHTML = `<div style="background:#ffffff"><div style="background:rgba(0,0,0,0.5)"><span data-t style="color:#ffffff">x</span></div></div>`;
		document.body.append(host);
		const r = checkContrast(host.querySelector("[data-t]") as HTMLElement);
		expect(r?.ratio).toBeGreaterThan(3.9);
		expect(r?.ratio).toBeLessThan(4.1);
	});

	it("a solid Badge on a theme's low-contrast brand fill warns once, a good one stays silent", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		const ok = await render(Badge, {
			tone: "brand",
			children: createRawSnippet(() => ({ render: () => "<span>OK</span>" })),
		});
		await settled();
		expect(warn.mock.calls.filter((c) => /contrast/.test(String(c[0])))).toEqual([]);
		ok.unmount();
		document.documentElement.style.setProperty("--ca-brand-fill", "#9ad1ff");
		const bad = await render(Badge, {
			tone: "brand",
			children: createRawSnippet(() => ({ render: () => "<span>Low</span>" })),
		});
		await settled();
		const said = () => warn.mock.calls.map((c) => String(c[0])).filter((m) => /contrast/.test(m));
		await expect.poll(() => said().length).toBe(1);
		expect(said()[0]).toMatch(/<Badge>.*\d+\.\d\d:1.*4\.5:1/);
		bad.unmount();
	});
});
