import { afterEach, describe, expect, it } from "vitest";
import { fadeIn, reveal, stagger } from "./index.js";
import { frames, reduce } from "./motion-test-utils.js";

// #1097: reveal plays once when 15% of the element is in view, stagger delays each child by 40 ms,
// reduced motion never hides anything, and without JS the content is simply there.
const live: HTMLElement[] = [];
function tall(height = 400) {
	const spacer = document.createElement("div");
	spacer.style.height = "3000px";
	const el = document.createElement("div");
	el.style.height = `${height}px`;
	el.textContent = "Section";
	document.body.append(spacer, el);
	live.push(spacer, el);
	return el;
}
const anims = (el: Element) => el.getAnimations();
const hidden = (el: Element) => getComputedStyle(el).opacity === "0";

afterEach(async () => {
	for (const el of live.splice(0)) el.remove();
	window.scrollTo(0, 0);
	await reduce(false);
});

describe("reveal (#1097)", () => {
	it("holds the element hidden, with no inline style, until it is seen", async () => {
		const el = tall();
		reveal(el);
		expect(hidden(el)).toBe(true);
		expect(getComputedStyle(el).transform).not.toBe("none");
		expect(el.style.opacity + el.style.transform).toBe("");
	});

	it("waits below 15% and plays once at 15%", async () => {
		const el = tall(400);
		reveal(el);
		// 40 px of 400 = 10% in view.
		window.scrollTo(0, el.offsetTop - innerHeight + 40);
		await frames();
		expect(anims(el)[0]?.playState).toBe("paused");
		// 100 px of 400 = 25% in view.
		window.scrollTo(0, el.offsetTop - innerHeight + 100);
		await expect.poll(() => anims(el).length).toBe(0);
		expect(hidden(el)).toBe(false);
		expect(getComputedStyle(el).transform).toBe("none");
	});

	it("does not play again when the element leaves and comes back", async () => {
		const el = tall(200);
		reveal(el);
		window.scrollTo(0, el.offsetTop - 100);
		await expect.poll(() => anims(el).length).toBe(0);
		window.scrollTo(0, 0);
		await frames();
		window.scrollTo(0, el.offsetTop - 100);
		await frames();
		expect(anims(el)).toHaveLength(0);
		expect(hidden(el)).toBe(false);
	});

	it("never hides anything under reduced motion", async () => {
		await reduce(true);
		const el = tall();
		reveal(el);
		expect(anims(el)).toHaveLength(0);
		expect(hidden(el)).toBe(false);
		expect(getComputedStyle(el).transform).toBe("none");
	});

	it("destroy releases the element", () => {
		const el = tall();
		const action = reveal(el);
		action?.destroy?.();
		expect(hidden(el)).toBe(false);
	});
});

describe("stagger (#1097)", () => {
	function list(n = 4) {
		const ul = document.createElement("ul");
		for (let i = 0; i < n; i++) ul.append(document.createElement("li"));
		for (const li of ul.children) li.textContent = "Row";
		document.body.append(ul);
		live.push(ul);
		return ul;
	}
	const delays = (ul: Element) =>
		[...ul.children].map((li) => Number(anims(li)[0]?.effect?.getTiming().delay));

	it("delays each child by 40 ms and hides the ones still waiting", () => {
		const ul = list();
		stagger(ul);
		expect(delays(ul)).toEqual([0, 40, 80, 120]);
		expect(hidden(ul.children[3] as Element)).toBe(true);
	});

	it("takes the step from the options", () => {
		const ul = list(3);
		stagger(ul, { step: 100 });
		expect(delays(ul)).toEqual([0, 100, 200]);
	});

	it("leaves every child clean once the cascade is done", async () => {
		const ul = list(3);
		stagger(ul);
		await expect.poll(() => [...ul.children].every((li) => anims(li).length === 0)).toBe(true);
		for (const li of ul.children) expect(hidden(li)).toBe(false);
	});

	it("never hides a child under reduced motion", async () => {
		await reduce(true);
		const ul = list();
		stagger(ul);
		for (const li of ul.children) {
			expect(anims(li)).toHaveLength(0);
			expect(hidden(li)).toBe(false);
		}
	});

	it("with on: view it waits until the list is on screen", async () => {
		const spacer = document.createElement("div");
		spacer.style.height = "3000px";
		document.body.append(spacer);
		live.push(spacer);
		const ul = list(2);
		stagger(ul, { on: "view" });
		await frames();
		expect(anims(ul.children[0] as Element)[0]?.playState).toBe("paused");
		window.scrollTo(0, ul.offsetTop - 100);
		await expect.poll(() => anims(ul.children[0] as Element)[0]?.playState).toBe("running");
	});
});

describe("fadeIn (#1097)", () => {
	it("is a Svelte transition on the duration token: opacity and an 8 px rise", () => {
		const el = document.createElement("div");
		document.body.append(el);
		live.push(el);
		const t = fadeIn(el);
		expect(t.duration).toBe(240);
		expect(t.css?.(0, 1)).toBe("opacity:0;transform:translateY(8px)");
		expect(t.css?.(1, 0)).toBe("opacity:1;transform:translateY(0px)");
	});

	it("has no duration under reduced motion", async () => {
		await reduce(true);
		const el = document.createElement("div");
		document.body.append(el);
		live.push(el);
		expect(fadeIn(el).duration).toBe(0);
	});
});
