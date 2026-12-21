import { afterAll, afterEach, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import {
	controlled,
	fromDefaults,
	save,
	stored,
} from "../../src/lib/components/ResizablePanels/layout-store.ts";

// DOM only for this file (localStorage); `afterAll` removes it so other unit files keep a bare Bun global.
GlobalRegistrator.register();
afterAll(() => GlobalRegistrator.unregister());
afterEach(() => localStorage.clear());

const specs = ["files", "editor", "terminal"].map((id) => ({ id, min: 10, max: 100 }));

describe("ResizablePanels layout sources (#1803)", () => {
	it("a saved layout round-trips only for the same panels", () => {
		save("ws", specs, [20, 50, 30]);
		expect(stored("ws", specs)).toEqual([20, 50, 30]);
		expect(stored("ws", specs.slice(0, 2))).toBeNull();
		expect(stored(undefined, specs)).toBeNull();
	});

	it("the app's sizes fit only with one finite value per panel, scaled to 100", () => {
		expect(controlled([1, 2, 1], specs)).toEqual([25, 50, 25]);
		expect(controlled([50, 50], specs)).toBeNull();
		expect(controlled([50, Number.NaN, 50], specs)).toBeNull();
	});

	it("panels without a default share what the others leave", () => {
		expect(fromDefaults([20, Number.NaN, Number.NaN])).toEqual([20, 40, 40]);
	});
});
