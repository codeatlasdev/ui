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

const shell = (surface: string) =>
	(document.body.innerHTML = `<main data-r="0 0 1280 800" style="opacity:1"><p data-r="0 0 1280 24" style="opacity:1">Tabs</p><div data-r="0 24 1280 752" style="opacity:1"${surface}></div><p data-r="0 776 1280 24" style="opacity:1">Status</p></main>`);

describe("a declared blank surface (#1797)", () => {
	it("is a hole for empty-band and dead-area when undeclared", async () => {
		shell("");
		expect((await detect(window, { only: ["empty-band"] })).map((f) => f.detector)).toEqual([
			"empty-band",
		]);
		expect((await auditAlive(window)).map((f) => f.detector)).toContain("dead-area");
	});

	it("is content once it declares data-ca-surface", async () => {
		shell(' data-ca-surface="terminal"');
		expect(await detect(window, { only: ["empty-band"] })).toEqual([]);
		expect((await auditAlive(window)).map((f) => f.detector)).not.toContain("dead-area");
	});
});
