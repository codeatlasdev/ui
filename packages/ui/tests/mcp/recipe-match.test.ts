import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { buildGuides, buildRecipes } from "../../scripts/build-manifest.ts";
import { findRecipes, recipePages } from "../../src/cli/mcp/recipe-match.ts";

const DIR = join(import.meta.dir, "../../../../site/src/demos/layout/screen-recipes");
const screens = readdirSync(DIR)
	.filter((f) => f.endsWith(".svelte"))
	.map((f) => ({
		page: "screen-recipes",
		title: f.replace(".svelte", ""),
		use: JSON.parse(readFileSync(join(DIR, f.replace(".svelte", ".meta.json")), "utf8")).use,
		source: readFileSync(join(DIR, f), "utf8"),
	}));
const pages = recipePages(buildRecipes(buildGuides()), screens);
const first = (name: string) => findRecipes(name, pages)[0]?.id;

describe("get_recipe finds a screen from a plain request (#2467)", () => {
	it("serves every Screen kind that has a demo", () => {
		const served = pages.filter((p) => p.id.startsWith("screen-"));
		expect(served.map((p) => p.id)).toEqual([...new Set(served.map((p) => p.id))]);
		expect(served).toHaveLength(screens.length);
		expect(served.every((p) => p.use && p.markdown.includes("```svelte\n<script"))).toBe(true);
	});

	it.each([
		["board", "screen-board"],
		["kanban", "screen-board"],
		["record", "screen-record"],
		["record detail with edit", "screen-record"],
		["wizard", "screen-wizard"],
		["multi-step form with draft", "screen-wizard"],
		["table", "list-page"],
		["filterable list table bulk actions", "list-page"],
		["tela de pedidos com filtros", "list-page"],
		["configurações da conta", "settings-page"],
	])("%s", (name, id) => {
		expect(first(name)).toBe(id);
	});

	it.each([
		["list", "list-page"],
		["settings", "settings-page"],
		["dashboard", "dashboard"],
		["App Shell", "app-shell"],
		["auth", "auth-pages"],
	])("still answers %s", (name, id) => {
		expect(first(name)).toBe(id);
	});

	it("answers nothing rather than a wrong page", () => {
		// "wallboard" holds "board" and "dashboard" too: only whole words count.
		for (const name of ["wallboard", "social feed", "public payment page"])
			expect(findRecipes(name, pages), name).toEqual([]);
	});
});
