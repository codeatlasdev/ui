import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import Harness from "./PageShellBanner.test.svelte";

// #1337: title, description, a shell-level banner and the body share one column and one left edge.
const left = (sel: string) =>
	Math.round((document.querySelector(sel) as HTMLElement).getBoundingClientRect().left);

describe("PageShell column (#1337)", () => {
	it("the shell banner starts on the title's axis", async () => {
		await page.viewport(1440, 900);
		const screen = await render(Harness);
		await expect.element(screen.getByRole("heading", { level: 1, name: "Calls" })).toBeVisible();
		expect(left(".ca-alert")).toBe(left(".ca-page-shell h1"));
		expect(left(".probe-body")).toBe(left(".ca-page-shell h1"));
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("contentMaxWidth caps the body under the title, which stays on the shared axis", async () => {
		await page.viewport(1440, 900);
		await render(Harness, { contentMaxWidth: "720px" });
		const body = (document.querySelector(".probe-body") as HTMLElement).getBoundingClientRect();
		expect(Math.round(body.width)).toBeLessThanOrEqual(720);
		expect(left(".probe-body")).toBe(left(".ca-page-shell h1"));
		expect(left(".ca-alert")).toBe(left(".ca-page-shell h1"));
	});

	it("width=reading keeps the body under the title instead of centring it", async () => {
		await page.viewport(1440, 900);
		await render(Harness, { width: "reading" });
		expect(left(".probe-body")).toBe(left(".ca-page-shell h1"));
	});
});
