import { afterAll, afterEach, beforeEach } from "bun:test";
import type { CraftDetectorName } from "../../../src/lib/testing/detectors/craft-defaults.ts";
import { detectCraft } from "../../../src/lib/testing/detectors/craft.ts";
import { layoutFromDataRect } from "../data-rect.ts";
import { holdWindowSize, releaseWindowSize } from "./window-size.ts";

/** A 390 by 800 screen laid out from `data-r`, cleared after each test. Returns the run of one detector on what is in `<body>`. */
export function detectorScreen(only: CraftDetectorName, clean: () => void = () => {}) {
	afterAll(layoutFromDataRect());
	beforeEach(() => holdWindowSize(390, 800));
	afterEach(() => {
		releaseWindowSize();
		clean();
		document.body.replaceChildren();
	});
	return () => detectCraft(window, { only: [only] });
}
