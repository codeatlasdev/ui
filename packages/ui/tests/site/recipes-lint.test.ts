import { describe, expect, it } from "bun:test";
import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { guardSource } from "../../src/cli/ui-guard.ts";

/**
 * #474: the recipes are copied whole into apps that run `codeatlas-ui lint`. A recipe that fails the
 * guard (`i18n-literal` first of all) teaches the wrong thing, so every svelte block of a recipe in
 * `CLEAN` is run through the guard, all rules, and must report nothing.
 *
 * `PENDING` are recipes still being moved to `src/lib/messages.ts` (see getting-started/app-copy).
 * A recipe leaves `PENDING` for `CLEAN` when it passes; a recipe in `PENDING` that already passes
 * fails the test, so the list only ever shrinks. A new recipe section must be in one of the two.
 */
const CLEAN = [
	"Editable sections",
	"Multi-step form with a saved draft",
	"Settings with permissions",
	"App shell",
	"Customers page",
	"List page",
	"Form page",
	"Settings page",
	"Auth pages",
	"Dashboard",
	"Dashboard with little data",
	"Admin list",
	"Dense grid",
	"Settings editor",
	"Reading page",
	"Map page",
	"Registration page",
	"Waitlist with a map",
	"Landing page",
	"Standalone page",
	"Invite or consent page",
];
const PENDING: string[] = [];
const DOCS = join(import.meta.dir, "../../../../site/src/content/docs/getting-started");
const RECIPES = join(DOCS, "recipes.mdx");
const LANDING = join(DOCS, "landing-page-recipe.mdx");
// The niche recipes live on their own pages (#1502) and stay under the same lint.
const RECIPE_FILES = [
	RECIPES,
	join(DOCS, "customers-page-recipe.mdx"),
	join(DOCS, "admin-list-recipe.mdx"),
	join(DOCS, "map-page-recipe.mdx"),
	join(DOCS, "sign-up-recipe.mdx"),
	join(DOCS, "record-edit-recipe.mdx"),
	join(DOCS, "wizard-settings-recipe.mdx"),
	LANDING,
];

interface Block {
	id: string;
	section: string;
	src: string;
	line: number;
}

function svelteBlocks(markdown: string): Block[] {
	const out: Block[] = [];
	const lines = markdown.split("\n");
	let section = "";
	let open: { start: number; lines: string[] } | undefined;
	lines.forEach((line, i) => {
		if (!open) {
			const h = line.match(/^## (.+)$/);
			if (h) section = h[1].trim();
			if (/^```svelte\s*$/.test(line)) open = { start: i + 2, lines: [] };
			return;
		}
		if (/^```\s*$/.test(line)) {
			const src = open.lines.join("\n");
			const name = src.match(/^<!-- (\S+) -->/)?.[1] ?? `${section}@${open.start}`;
			out.push({ id: name, section, src, line: open.start });
			open = undefined;
		} else open.lines.push(line);
	});
	return out;
}

const blocks = RECIPE_FILES.flatMap((f) => svelteBlocks(readFileSync(f, "utf8")));
const findings = (b: Block) =>
	guardSource("recipe.svelte", b.src, { allow: [] }).map(
		(v) => `${v.rule} line ${v.line}: ${v.message}`
	);

describe("recipe page code blocks pass the UI guard (#474)", () => {
	it("finds the svelte blocks of every recipe", () => {
		expect(blocks.length).toBeGreaterThanOrEqual(8);
	});

	it("lists every recipe section that has a svelte block", () => {
		const sections = [...new Set(blocks.map((b) => b.section))];
		expect(sections.filter((s) => ![...CLEAN, ...PENDING].includes(s))).toEqual([]);
	});

	for (const b of blocks.filter((x) => CLEAN.includes(x.section)))
		it(`${b.section}: ${b.id}`, () => {
			expect(findings(b)).toEqual([]);
		});

	for (const b of blocks.filter((x) => PENDING.includes(x.section)))
		it(`pending ${b.section}: ${b.id} still fails (move it to CLEAN once it passes)`, () => {
			expect(findings(b).length).toBeGreaterThan(0);
		});
});

// `get_recipe` hands one of these to an agent for each kind of screen, and it copies the file whole.
describe("the Screen recipes pass the UI guard as they are (#2474)", () => {
	const DIR = join(import.meta.dir, "../../../../site/src/demos/layout/screen-recipes");
	const recipes = globSync("*.svelte", { cwd: DIR }).map((name) => ({
		name,
		src: readFileSync(join(DIR, name), "utf8"),
	}));

	it("with nothing to fix before the app's own work starts", () => {
		expect(recipes).toHaveLength(10);
		const found = recipes.flatMap(({ name, src }) =>
			guardSource(name, src, { allow: [] }).map((v) => `${name}:${v.line} ${v.rule}`)
		);
		expect(found).toEqual([]);
	});

	it("with at most five lines of CSS each: the components do the layout", () => {
		const long = recipes.filter(({ src }) => {
			const css = src.match(/<style>\n([\s\S]*?)<\/style>/)?.[1] ?? "";
			return css.split("\n").filter((l) => l.trim()).length > 5;
		});
		expect(long.map((r) => r.name)).toEqual([]);
	});
});

// Pasted first, then kept: once the recipes are in the app, `check` reports any literal text left in it.
describe("the installation Verify page passes the UI guard", () => {
	it("has no literal text in its template", () => {
		const doc = readFileSync(join(DOCS, "installation.mdx"), "utf8");
		const [verify] = svelteBlocks(doc.slice(doc.indexOf("## Verify")));
		expect(findings(verify)).toEqual([]);
	});
});

describe("list page recipe links (#507)", () => {
	it("exports through downloadFile, not a link to a route the recipe never defines", () => {
		const src = blocks
			.filter((b) => b.section === "List page")
			.map((b) => b.src)
			.join("\n");
		const defined = [
			...readFileSync(RECIPES, "utf8").matchAll(/<!-- src\/routes\/(\S+)\/\+page\.svelte/g),
		].map((m) => `/${m[1].replace(/\([^)]*\)\//g, "")}`);
		const links = [...src.matchAll(/href="(\/[^"#]*)"/g)].map((m) => m[1]);
		expect(links.filter((l) => !defined.includes(l))).toEqual([]);
	});
});

describe("landing recipe links (#517, #526)", () => {
	// The landing page is copied whole into an app that prerenders: a link to a route nobody
	// created fails `vite build` with a 404 "linked from /". Copied ALONE it must still build, so
	// every internal link is an in-page anchor; the only route is the one `signUp`/`signIn`
	// constant, which a reader points at the Auth pages recipe's routes on purpose.
	const section = readFileSync(LANDING, "utf8");
	const fences = [...section.matchAll(/```(?:svelte|ts)\n([\s\S]*?)```/g)]
		.map((m) => m[1])
		.join("\n");

	it("has no literal route link: every internal href is an anchor or goes through a constant", () => {
		const links = [...fences.matchAll(/\bhref(?:=|:\s*)"(\/[^"#]*)/g)].map((m) => m[1]);
		expect(links).toEqual([]);
	});

	it("declares the sign-up and sign-in targets once, as anchors a standalone copy can prerender", () => {
		expect(fences).toMatch(/const signUp = "#pricing"/);
		expect(fences).toMatch(/const signIn = "#pricing"/);
	});
});

describe("settings recipe Switch naming (#525)", () => {
	// SettingItem is a wrapping <label>: it names the Switch inside it (SettingItem.svelte.test.ts).
	// A recipe that adds an aria-label on top, or tells readers to, contradicts the SettingItem page.
	it("does not tell a Switch inside a SettingItem to carry its own aria-label", () => {
		const doc = readFileSync(RECIPES, "utf8");
		const wrapped = [...doc.matchAll(/<SettingItem\b[\s\S]*?<\/SettingItem>/g)]
			.map((m) => m[0])
			.filter((s) => /<Switch\b[^>]*aria-label=/.test(s));
		expect(wrapped).toEqual([]);
		expect(doc).not.toMatch(/Switch[^.\n]*SettingItem[^.\n]*an `aria-label`/);
	});
});
