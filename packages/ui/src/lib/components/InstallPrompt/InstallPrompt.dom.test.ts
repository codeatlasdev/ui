import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { checkA11y, render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import InstallPrompt from "./InstallPrompt.svelte";

describe("InstallPrompt", () => {
	beforeEach(() => localStorage.clear());
	afterEach(() => localStorage.clear());

	it("has no accessibility violation", async () => {
		const { container } = render(InstallPrompt, { mode: "ios" });
		await until(() => container.querySelector("section.ca-install"));
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("names each prompt of a page by its own title (#2793)", async () => {
		render(InstallPrompt, { mode: "ios" });
		render(InstallPrompt, { mode: "ios", storageKey: "second" });
		const prompts = await until(() => {
			const all = [...document.querySelectorAll<HTMLElement>("section.ca-install")];
			return all.length === 2 ? all : null;
		});
		const titles = prompts.map((s) =>
			document.getElementById(s.getAttribute("aria-labelledby") ?? "")
		);
		expect(titles.map((title, i) => title !== null && prompts[i].contains(title))).toEqual([
			true,
			true,
		]);
	});
});
