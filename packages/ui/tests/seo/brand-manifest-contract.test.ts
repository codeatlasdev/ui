import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { generateBrand } from "../../src/lib/integrations/brand.js";
import { cleanTmp, tmpDir } from "../_helpers/tmp";
import consumer from "../fixtures/consumer-manifest.json";

// #1187: the manifest a consumer used to write by hand (the fixture) is what `generateBrand` writes
// from the same fields. The fixture lists the contract: its keys are the fields compared.

afterAll(cleanTmp);

const MARK =
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path stroke="{{ink}}" d="M2 2h28"/><path fill="{{spark}}" d="M10 10h8v8z"/></svg>';
const ROUTES = ["/", "/orders", "/cart", "/messages", "/account"];
const GENERATED = new Set(["name", "short_name", "background_color", "theme_color", "icons"]);

async function generate(files: string[], routes: string[] = ROUTES) {
	const root = tmpDir("brand-contract-");
	for (const f of files) {
		mkdirSync(dirname(join(root, "static", f)), { recursive: true });
		writeFileSync(join(root, "static", f), "x");
	}
	const outDir = join(root, "static/brand");
	const { id, shortcuts, screenshots, ...rest } = consumer;
	const assets = await generateBrand({
		mark: MARK,
		theme: {},
		outDir,
		name: "Shop",
		manifest: { id, shortcuts, screenshots, routes, ...rest } as Parameters<
			typeof generateBrand
		>[0]["manifest"],
	});
	return JSON.parse(readFileSync(join(outDir, `manifest.${assets.hash}.webmanifest`), "utf8"));
}

const shots = consumer.screenshots.map((s) => s.src.slice(1));

describe("generated manifest against the consumer's (#1187)", () => {
	it("equals the consumer's manifest on every field of the contract", async () => {
		const m = await generate(shots);
		for (const [key, value] of Object.entries(consumer))
			expect([key, m[key]]).toEqual([key, value]);
	});

	it("writes nothing the contract does not list besides the brand's own fields", async () => {
		const m = await generate(shots);
		const extra = Object.keys(m).filter((k) => !(k in consumer) && !GENERATED.has(k));
		expect(extra).toEqual([]);
	});

	it("keeps the four shortcuts in the consumer's order, each on a route of the app", async () => {
		const m = await generate(shots);
		expect(m.shortcuts.map((s: { url: string }) => new URL(s.url, "https://x").pathname)).toEqual([
			"/orders",
			"/cart",
			"/messages",
			"/account",
		]);
	});

	it("fails when a shortcut points at a route the app does not have", async () => {
		await expect(generate(shots, ["/", "/orders", "/cart", "/messages"])).rejects.toThrow(
			/shortcut.*\/account.*route/i
		);
	});

	it("fails when a screenshot of the contract is not in the public directory", async () => {
		await expect(generate(shots.slice(0, 1))).rejects.toThrow(
			/screenshot.*screenshots\/wide\.png/i
		);
	});
});
