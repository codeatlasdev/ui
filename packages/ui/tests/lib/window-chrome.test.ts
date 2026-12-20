import { describe, expect, it } from "bun:test";
import { parseButtonLayout, windowChrome } from "../../src/lib/window/plan.js";

// #1315: one title row on every OS. The plan says what the page draws and what the system owns.
describe("parseButtonLayout (#1315)", () => {
	it("reads the GNOME default: nothing at the start, three buttons at the end", () => {
		expect(parseButtonLayout("appmenu:minimize,maximize,close")).toEqual({
			start: [],
			end: ["minimize", "maximize", "close"],
		});
	});

	it("reads a macOS-style layout with close on the left", () => {
		expect(parseButtonLayout("close,minimize,maximize:")).toEqual({
			start: ["close", "minimize", "maximize"],
			end: [],
		});
	});

	it("splits at the colon and keeps order on both sides", () => {
		expect(parseButtonLayout("close:minimize,maximize")).toEqual({
			start: ["close"],
			end: ["minimize", "maximize"],
		});
	});

	it("ignores appmenu, icon, spacer, unknown words, case and whitespace", () => {
		expect(parseButtonLayout(" icon, Close : spacer, MAXIMIZE , nonsense ")).toEqual({
			start: ["close"],
			end: ["maximize"],
		});
	});

	it("a layout without a colon puts every button at the end; empty and repeated entries collapse", () => {
		expect(parseButtonLayout("minimize,close,close")).toEqual({
			start: [],
			end: ["minimize", "close"],
		});
		expect(parseButtonLayout("")).toEqual({ start: [], end: [] });
	});
});

describe("windowChrome (#1315)", () => {
	it("macOS: system menubar and traffic lights inside the row, no page caption buttons", () => {
		const p = windowChrome({ os: "macos" });
		expect(p).toMatchObject({
			nativeTitleBar: "overlay",
			nativeMenubar: true,
			appMenuInRow: false,
			doubleClickMaximizes: true,
		});
		expect(p.captions).toEqual({ start: [], end: [] });
	});

	it("Windows: no native bar or menubar, three buttons on the right, ⋯ in the row", () => {
		const p = windowChrome({ os: "windows" });
		expect(p).toMatchObject({
			nativeTitleBar: "none",
			nativeMenubar: false,
			glyphs: "windows",
			appMenuInRow: true,
			doubleClickMaximizes: true,
		});
		expect(p.captions).toEqual({ start: [], end: ["minimize", "maximize", "close"] });
	});

	it("Linux: symbolic buttons in the order and side of the desktop's layout", () => {
		const p = windowChrome({ os: "linux", buttonLayout: "close:minimize,maximize" });
		expect(p).toMatchObject({
			nativeTitleBar: "none",
			nativeMenubar: false,
			glyphs: "symbolic",
			appMenuInRow: true,
		});
		expect(p.captions).toEqual({ start: ["close"], end: ["minimize", "maximize"] });
	});

	it("Linux without a layout falls back to the GNOME default", () => {
		expect(windowChrome({ os: "linux" }).captions).toEqual({
			start: [],
			end: ["minimize", "maximize", "close"],
		});
	});

	it("Linux with a layout that names no button keeps the three at the end", () => {
		expect(windowChrome({ os: "linux", buttonLayout: "appmenu:" }).captions.end).toEqual([
			"minimize",
			"maximize",
			"close",
		]);
	});

	it("a tiling window manager owns the window: no buttons, no double-click, the ⋯ stays", () => {
		const p = windowChrome({ os: "linux", tiling: true, buttonLayout: "close:minimize" });
		expect(p.captions).toEqual({ start: [], end: [] });
		expect(p.doubleClickMaximizes).toBe(false);
		expect(p.appMenuInRow).toBe(true);
		expect(p.nativeTitleBar).toBe("none");
	});

	it("reduced transparency asks for an opaque row", () => {
		expect(windowChrome({ os: "windows" }).opaque).toBe(false);
		expect(windowChrome({ os: "windows", prefersReducedTransparency: true }).opaque).toBe(true);
	});
});
