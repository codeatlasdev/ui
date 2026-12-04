import { expect, test, waitIslands } from "./fixtures";

// #1035: `waitIslands` looped over every rendered `astro-island[ssr]` with no deadline, so one island that
// never hydrates (a chunk that failed to load, a `client:visible` island that can never intersect) held the
// test until its 30 s timeout, and the report could not say which island it was.
const ISLAND = (url: string, client: string, style = "") =>
	`<astro-island ssr client="${client}" component-url="${url}"><div style="${style}">x</div></astro-island>`;

test.describe("waitIslands (#1035)", () => {
	test.setTimeout(10_000);

	test("a visible island that is never rendered does not hold the wait", async ({ page }) => {
		await page.setContent(ISLAND("/_astro/Hidden.js", "visible", "display:none"));
		await waitIslands(page, "astro-island", 2_000);
	});

	test("a pending island fails the wait fast and is named", async ({ page }) => {
		await page.setContent(
			ISLAND("/_astro/Stuck.js", "visible", "height:40px") +
				ISLAND("/_astro/Boot.js", "load") +
				ISLAND("/_astro/Hidden.js", "visible", "display:none")
		);
		const error = await waitIslands(page, "astro-island", 1_000).then(
			() => "",
			(e: Error) => e.message
		);
		expect(error).toContain("/_astro/Stuck.js (client:visible, chunk: no response)");
		expect(error).toContain("/_astro/Boot.js (client:load, chunk: no response)");
		expect(error).not.toContain("Hidden.js");
	});

	test("a chunk request that stalls on a real style page names its island", async ({ page }) => {
		// Never answered: the browser waits for the module forever, like a chunk lost under CI load.
		await page.route(/\/_astro\/Showcase\.[^/]*\.js$/, () => {});
		await page.goto("/styles/swiss/");
		const error = await waitIslands(page, "astro-island", 3_000).then(
			() => "",
			(e: Error) => e.message
		);
		expect(error).toMatch(/\/_astro\/Showcase\.[^ ]*\.js \(client:visible, chunk: no response\)/);
	});

	test("an island whose chunk answered says so, to tell a stall from a hydration failure", async ({
		page,
	}) => {
		// The module is served but throws, on the retry (`?astro-retry=`) too: the chunk arrived, the island never hydrates.
		await page.route(/\/_astro\/Showcase\.[^/]*\.js(\?.*)?$/, (route) =>
			route.fulfill({ contentType: "text/javascript", body: "throw new Error('broken chunk')" })
		);
		await page.goto("/styles/swiss/");
		const error = await waitIslands(page, "astro-island", 3_000).then(
			() => "",
			(e: Error) => e.message
		);
		expect(error).toMatch(/\/_astro\/Showcase\.[^ ]*\.js \(client:visible, chunk: loaded\)/);
	});
});
