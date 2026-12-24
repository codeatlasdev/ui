import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { keepDevStyles } from "../../src/lib/kit/dev-styles.js";

beforeAll(() => GlobalRegistrator.register());
afterAll(() => GlobalRegistrator.unregister());

const frame = () => new Promise((r) => requestAnimationFrame(r));

describe("keepDevStyles (#2610)", () => {
	it("keeps SvelteKit's inlined style until the frames after its removal", async () => {
		keepDevStyles();
		const style = document.createElement("style");
		style.setAttribute("data-sveltekit", "");
		document.head.append(style);
		await new Promise((r) => setTimeout(r));
		style.remove();
		expect(style.isConnected).toBe(true);
		for (let i = 0; i < 3; i++) await frame();
		expect(style.isConnected).toBe(false);
	});
});
