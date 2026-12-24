#!/usr/bin/env bun
/// <reference types="bun" />
/**
 * Writes `site/src/data/stage-heights.json`: how tall each demo is on its gallery page, on a phone and on a desktop.
 * The page reserves that room while the demo loads, so nothing under it moves. Only demos taller than the stage's own
 * minimum are listed; one that changed since is only a small move at load, never a wrong page.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { cli } from "../../scripts/lib/cli.ts";

const { flags } = cli({
	usage: "usage: bun site/scripts/stage-heights.ts --base <url of the built site>",
	options: { base: { type: "string", default: "http://127.0.0.1:4321" } },
});
const SITE = fileURLToPath(new URL("..", import.meta.url));
/** `--iv-stage-min-h` of ItemStage.svelte at each width. */
const VIEWS = [
	{ width: 390, min: 192 },
	{ width: 1470, min: 224 },
];
const index = JSON.parse(readFileSync(join(SITE, "public/api/v1/index.json"), "utf8"));
const ids: string[] = index.entries.map((e: { id: string }) => e.id);
const heights: Record<string, number[]> = {};
const browser = await chromium.launch();
for (const [i, { width, min }] of VIEWS.entries()) {
	const queue = [...ids];
	const context = await browser.newContext({
		viewport: { width, height: 900 },
		hasTouch: width < 600,
		isMobile: width < 600,
	});
	const read = async () => {
		const page = await context.newPage();
		for (let id = queue.shift(); id; id = queue.shift()) {
			await page.goto(`${flags.base}/gallery/${id}/`, { waitUntil: "load" });
			const stage = page.locator(".iv-stage");
			await page
				.waitForFunction(() => !document.querySelector(".iv-stage__note"), undefined, {
					timeout: 10_000,
				})
				.catch(() => {});
			await page.waitForTimeout(250);
			const height = await stage.evaluate((el) => Math.round(el.getBoundingClientRect().height));
			if (height > min + 8) {
				heights[id] ??= VIEWS.map(() => 0);
				heights[id][i] = height;
			}
		}
	};
	await Promise.all(Array.from({ length: 6 }, read));
}
await browser.close();
const sorted = Object.fromEntries(Object.entries(heights).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(join(SITE, "src/data/stage-heights.json"), `${JSON.stringify(sorted)}\n`);
console.log(
	`stage-heights: ${Object.keys(sorted).length} of ${ids.length} demos are taller than the stage`
);
