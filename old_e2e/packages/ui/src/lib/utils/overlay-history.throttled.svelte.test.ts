import { describe, it } from "vitest";
import { backInSameTaskAsClose, settle, useOverlayBridge } from "../../../tests/overlay-history";
import { useCpuThrottle } from "../../../tests/throttle";

// #858: a Back pressed in the same task as a close must not step past the page's own entry, however late the
// browser delivers the traversal. Same flow as overlay-history.svelte.test.ts under CDP CPU throttling, so the
// slow-machine ordering is reproduced on demand instead of only in a loaded land gate.
describe("bridgeOverlaysToHistory under 40x CPU throttle", () => {
	useOverlayBridge({ grace: 300 });
	useCpuThrottle(40);

	it(
		"a Back in the same task as a close is the close: the page keeps its own entry (#858)",
		() => backInSameTaskAsClose(() => settle(1500)),
		90_000
	);
});
