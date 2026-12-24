import { afterAll, afterEach, beforeAll, describe, expect, it, mock } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { holdEarlyPress } from "../../../../site/src/lib/early-press.ts";

const settle = () =>
	new Promise((resolve) => queueMicrotask(() => queueMicrotask(() => resolve(null))));

describe("a press before the island is ready", () => {
	beforeAll(() => {
		GlobalRegistrator.register({ url: "http://localhost/" });
		holdEarlyPress(1000);
	});
	afterEach(() => document.body.replaceChildren());
	afterAll(() => GlobalRegistrator.unregister());

	/** An island as the server sends it; `wake` is what hydration does. */
	const page = () => {
		document.body.innerHTML = `<astro-island ssr><button id="a">A</button><button id="b">B</button></astro-island><button id="c">C</button>`;
		const at = (id: string) => document.getElementById(id) as HTMLButtonElement;
		const answers = { a: mock(), b: mock(), c: mock() };
		const wake = async () => {
			for (const id of ["a", "b"] as const) at(id).addEventListener("click", answers[id]);
			document.querySelector("astro-island")?.removeAttribute("ssr");
			await settle();
		};
		return { at, answers, wake };
	};

	it("shows that it waits and is answered once", async () => {
		const { at, answers, wake } = page();
		at("a").click();
		expect(at("a").getAttribute("aria-busy")).toBe("true");
		await wake();
		expect(answers.a).toHaveBeenCalledTimes(1);
		expect(at("a").hasAttribute("aria-busy")).toBe(false);
		at("a").click();
		expect(answers.a).toHaveBeenCalledTimes(2);
	});

	it("keeps only the last press", async () => {
		const { at, answers, wake } = page();
		at("a").click();
		at("b").click();
		await wake();
		expect(answers.a).not.toHaveBeenCalled();
		expect(answers.b).toHaveBeenCalledTimes(1);
	});

	it("forgets a press the visitor moved on from, and leaves a ready button alone", async () => {
		const { at, answers, wake } = page();
		at("c").addEventListener("click", answers.c);
		at("a").click();
		at("c").click();
		expect(answers.c).toHaveBeenCalledTimes(1);
		await wake();
		expect(answers.a).not.toHaveBeenCalled();
	});
});
