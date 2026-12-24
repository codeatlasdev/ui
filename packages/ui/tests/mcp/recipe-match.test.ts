import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { buildGuides, buildRecipes } from "../../scripts/build-manifest.ts";
import { RECIPE_PAGES } from "../../scripts/recipes.ts";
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
/** The recipe a request gets, `undefined` when it gets a choice or nothing. */
const first = (name: string) => {
	const { hits, clear } = findRecipes(name, pages);
	return clear ? hits[0].id : undefined;
};

describe("get_recipe finds a screen from a plain request (#2467)", () => {
	it("reads every recipe page of the docs", () => {
		const docs = join(import.meta.dir, "../../../../site/src/content/docs/getting-started");
		const written = readdirSync(docs)
			.filter((f) => /(^recipes|-recipe)\.mdx$/.test(f))
			.map((f) => `getting-started/${f.replace(".mdx", "")}`);
		expect([...RECIPE_PAGES].sort()).toEqual(written.sort());
	});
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
		["ficha do pedido editar", "editable-sections"],
		["ações em massa", "customers-page"],
		["multi-step form draft", "multi-step-form-with-a-saved-draft"],
		["settings permissions", "settings-with-permissions"],
		["wizard", "screen-wizard"],
		["multi-step form with draft", "multi-step-form-with-a-saved-draft"],
		["table", "list-page"],
		["filterable list table bulk actions", "list-page"],
		["tela de pedidos com filtros", "list-page"],
		["team chat like slack", "team-chat-timeline"],
		["community app like discord", "community-app-shell"],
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
			expect(findRecipes(name, pages).hits, name).toEqual([]);
	});
});

describe("get_recipe reads what a request is about", () => {
	it.each([
		["members table with invite dialog", "customers-page"],
		["invite team members", "customers-page"],
		["customers list with a delete dialog", "customers-page"],
		["accept an organisation invitation", "invite-or-consent-page"],
		["sign in screen", "auth-pages"],
		["I need a log in page", "auth-pages"],
		["sign up page", "registration-page"],
		["signup", "registration-page"],
		["waitlist", "waitlist-with-a-map"],
		["settings for my account", "settings-page"],
		["chat app with conversations", "screen-master-detail"],
		["users table with filters", "list-page"],
		["dashboard with charts", "dashboard"],
		["pricing page", "landing-page"],
		["build me a map", "map-page"],
	])("%s", (name, id) => {
		expect(first(name)).toBe(id);
	});

	it("offers the candidates when two fit as well", () => {
		const { hits, clear } = findRecipes("invite settings", pages);
		expect(clear).toBe(false);
		expect(hits.map((h) => h.id)).toEqual(
			expect.arrayContaining(["invite-or-consent-page", "settings-page"])
		);
		expect(hits.every((h) => h.use && !h.use.includes("\n"))).toBe(true);
	});
});
