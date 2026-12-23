import { afterAll, afterEach, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { layoutFromDataRect } from "../_helpers/data-rect.ts";

GlobalRegistrator.register();
layoutFromDataRect();
afterAll(() => GlobalRegistrator.unregister());

const { detect } = await import("../../src/lib/testing/detectors.ts");
const { auditAlive } = await import("../../src/lib/testing/alive.ts");

// #1797: a desktop workspace has regions that are blank by nature (an empty editor, a quiet terminal, a canvas with
// nothing on it). Declared with `data-ca-surface`, such a region is content: the measures of empty space do not call
// it a hole. happy-dom lays nothing out: a box is its `data-r="left top width height"` and a text's rects are its
// parent's box, `opacity: 1` is written out (happy-dom leaves it empty); the window is 1280 by 800.
Object.defineProperty(window, "innerWidth", { value: 1280, configurable: true });
Object.defineProperty(window, "innerHeight", { value: 800, configurable: true });
afterEach(() => document.body.replaceChildren());

/** One screen (800 px), or a page of `height`: tabs at the top, a status line at the bottom, the region between them. */
const shell = (surface: string, height = 800) =>
	(document.body.innerHTML = `<main data-r="0 0 1280 ${height}" style="opacity:1"><p data-r="0 0 1280 24" style="opacity:1">Tabs</p><div data-r="0 24 1280 ${height - 48}" style="opacity:1"${surface}></div><p data-r="0 ${height - 24} 1280 24" style="opacity:1">Status</p></main>`);

describe("a declared blank surface (#1797)", () => {
	it("is a hole when undeclared: dead-area says so on one screen, empty-band on a page (#2668)", async () => {
		shell("", 1600);
		expect(await detect(window, { only: ["empty-band"] })).toHaveLength(1);
		shell("");
		expect(await detect(window, { only: ["empty-band"] })).toEqual([]);
		expect((await auditAlive(window)).map((f) => f.detector)).toContain("dead-area");
	});

	it("is content once it declares data-ca-surface", async () => {
		shell(' data-ca-surface="terminal"', 1600);
		expect(await detect(window, { only: ["empty-band"] })).toEqual([]);
		shell(' data-ca-surface="terminal"');
		expect((await auditAlive(window)).map((f) => f.detector)).not.toContain("dead-area");
	});
});
