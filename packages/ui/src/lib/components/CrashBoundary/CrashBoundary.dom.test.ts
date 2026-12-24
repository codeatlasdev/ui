import { afterEach, describe, expect, it, mock } from "bun:test";
import {
	checkA11y,
	click,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./Crash.test.svelte";
import { crashPage } from "./crash-load.ts";

const load = crashPage.load;
afterEach(() => {
	crashPage.load = load;
});
const retry = () =>
	until(() =>
		[...document.querySelectorAll("button")].find((b) => /Try again/.test(b.textContent!))
	);

describe("CrashBoundary (#2504)", () => {
	for (const offline of [false, true]) {
		it(`keeps the page and retries${offline ? " when its chunk cannot load" : ""}`, async () => {
			if (offline) crashPage.load = () => Promise.reject(new Error("offline"));
			let broken = true;
			const onerror = mock();
			const { container } = render(Harness, { broken: () => broken, onerror });
			await retry();
			await until(() => container.textContent?.includes("This screen stopped working."));
			expect(container.textContent).toContain("Rail");
			expect(onerror).toHaveBeenCalledTimes(1);
			expect(await checkA11y(container)).toHaveNoViolations();
			broken = false;
			await click(await retry());
			expect(container.textContent).toContain("Fine");
		});
	}
});
