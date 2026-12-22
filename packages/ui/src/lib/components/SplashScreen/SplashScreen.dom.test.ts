import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { createRawSnippet, tick } from "svelte";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import SplashScreen from "./SplashScreen.svelte";

// #2347: the target stayed visible under the flying logo, so two marks showed.
type Fake = { el: Element; frames: unknown; cancelled: boolean; onfinish?: () => void };
let runs: Fake[] = [];
const animate = Element.prototype.animate;
const box = Element.prototype.getBoundingClientRect;

beforeAll(() => {
	Element.prototype.animate = function (this: Element, frames: unknown) {
		const run: Fake = { el: this, frames, cancelled: false };
		runs.push(run);
		return Object.assign(run, {
			cancel: () => {
				run.cancelled = true;
			},
		}) as unknown as Animation;
	};
	Element.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 40, 40);
});
afterAll(() => {
	Element.prototype.animate = animate;
	Element.prototype.getBoundingClientRect = box;
});

/** Whether an animation still holds the element at opacity 0. */
const hidden = (el: Element) =>
	runs.some(
		(r) => r.el === el && !r.cancelled && JSON.stringify(r.frames).includes('"opacity":[0')
	);

async function fly() {
	runs = [];
	const target = document.body.appendChild(document.createElement("span"));
	target.id = "mark";
	const view = render(SplashScreen, {
		target: "#mark",
		minDuration: 0,
		logo: createRawSnippet(() => ({ render: () => "<b>logo</b>" })),
	});
	await tick();
	const flight = runs.find((r) => r.el.classList.contains("ca-splash__logo"));
	return { view, target, flight: flight as Fake };
}

describe("SplashScreen flight", () => {
	it("hides the target while the logo flies, and shows it on finish", async () => {
		const { view, target, flight } = await fly();
		expect(hidden(target)).toBe(true);
		expect(await checkA11y(view.container)).toHaveNoViolations();
		flight.onfinish?.();
		await tick();
		expect(hidden(target)).toBe(false);
	});

	it("shows the target when unmounted mid-flight", async () => {
		const { view, target } = await fly();
		view.unmount();
		expect(hidden(target)).toBe(false);
		expect(runs.some((r) => r.el === target)).toBe(true);
	});
});
