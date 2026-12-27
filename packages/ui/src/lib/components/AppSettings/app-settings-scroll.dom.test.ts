import { afterAll, afterEach, beforeAll, describe, expect, it, spyOn } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { applySheet } from "../../../../tests/_helpers/dom-layer/sheet.ts";
import AppSettings from "./AppSettings.svelte";

// #3079: embedded in a fixed-height column, nobody scrolled: `scroll` says who does.
const cleanups: (() => void)[] = [];
beforeAll(() => {
	cleanups.push(applySheet(new URL("../../styles/tokens.css", import.meta.url)));
	cleanups.push(applySheet(new URL("./app-settings.css", import.meta.url)));
});
afterAll(() => {
	for (const c of cleanups) c();
});
afterEach(() => {
	document.body.replaceChildren();
});

const tabs = [{ value: "general", label: "General" }];
const overflow = (props: Record<string, unknown>) => {
	const { container } = render(AppSettings, { tabs, activeTab: "general", ...props });
	const of = (c: string) => getComputedStyle(container.querySelector(c) as HTMLElement);
	return [of(".ca-app-settings").overflow, of(".ca-app-settings__content").overflowY];
};

describe("AppSettings scroll", () => {
	it.each([
		["standalone", {}, ["hidden", "auto"]],
		["embedded", { embedded: true }, ["visible", "visible"]],
		["embedded, self", { embedded: true, scroll: "self" }, ["hidden", "auto"]],
		["standalone, page", { scroll: "page" }, ["visible", "visible"]],
	])("%s", (_, props, expected) => {
		expect(overflow(props)).toEqual(expected);
	});
});

/** happy-dom lays nothing out: the settings are 900px of content inside a host 400px tall. */
async function warnings(host: string, props: Record<string, unknown>) {
	const warn = spyOn(console, "warn").mockImplementation(() => {});
	const rect = spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
		() => new DOMRect(0, 0, 800, 400)
	);
	const height = spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(900);
	const { container } = render(AppSettings, {
		tabs,
		activeTab: "general",
		embedded: true,
		...props,
	});
	container.style.cssText = host;
	await (await import("./cut-warn.ts")).looked();
	const said = warn.mock.calls.filter((c) => String(c[0]).includes('scroll="self"')).length;
	for (const s of [warn, rect, height]) s.mockRestore();
	return said;
}

describe("AppSettings cut warning", () => {
	// Each case warns or not on its own element: `devWarn` speaks once, so the warning case runs last.
	it("is silent when the host scrolls or the settings scroll themselves", async () => {
		expect(await warnings("overflow-y: auto", {})).toBe(0);
		expect(await warnings("overflow-y: hidden", { scroll: "self" })).toBe(0);
	});

	it("warns when a clipping host cuts the page", async () => {
		expect(await warnings("overflow-y: hidden", {})).toBe(1);
	});
});
