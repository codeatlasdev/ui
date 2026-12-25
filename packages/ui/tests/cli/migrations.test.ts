import { afterAll, describe, expect, it } from "bun:test";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { CODEMOD_IDS, migrate } from "../../src/cli/migrate.ts";
import { checkChangelog, checkChangeset } from "../../src/cli/migration-policy.ts";
import {
	loadMigrations,
	migrationMarkdown,
	minorBehaviour,
	migrationsBetween,
} from "../../src/cli/migrations.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

afterAll(cleanTmp);

const ROOT = join(import.meta.dir, "../../../..");
const all = loadMigrations();
const entries = all.flatMap((m) => m.entries);

describe("migration registry (#382)", () => {
	it("has one file per major from 1 to the current one, every entry well formed", () => {
		expect(all.map((m) => m.major)).toEqual([1, 2, 3, 4, 5]);
		for (const e of entries) {
			expect(e.id, e.id).toMatch(/^v\d+-[a-z0-9-]+$/);
			expect(["rename", "removed", "behavior"], e.id).toContain(e.kind);
			expect(["yes", "partial", "no"], e.id).toContain(e.codemod);
			expect(e.note.length, e.id).toBeGreaterThan(10);
			if (e.detect) expect(() => new RegExp(e.detect as string), e.id).not.toThrow();
		}
		expect(new Set(entries.map((e) => e.id)).size).toBe(entries.length);
		for (const m of all)
			for (const e of m.entries) expect(e.id.startsWith(`v${m.major}-`)).toBe(true);
	});

	it("lists the known breaking changes with the codemod verdict", () => {
		const by = (id: string) => entries.find((e) => e.id === id);
		expect(by("v3-grid-columns")?.codemod).toBe("partial");
		expect(by("v3-glasscard-to-card")?.codemod).toBe("yes");
		expect(by("v2-modal-overlay-dialog")?.codemod).toBe("no");
		expect(by("v4-selectable-class")?.codemod).toBe("yes");
		expect(by("v2-setlocale-i18nprovider")?.codemod).toBe("partial");
		expect(by("v1-brandpreset-presetdefinition")?.codemod).toBe("yes");
		// #1857: 4 -> 5 API changes an app meets as a type error or lost data.
		expect(by("v5-numberfield-null")?.codemod).toBe("no");
		expect(by("v5-button-variant-text")?.codemod).toBe("yes");
		expect(by("v5-display-options-storage")?.codemod).toBe("no");
	});

	it("never claims a codemod that migrate does not implement", () => {
		for (const e of entries.filter((x) => x.codemod !== "no"))
			expect(CODEMOD_IDS, e.id).toContain(e.codemodId ?? "");
		for (const e of entries.filter((x) => x.codemod === "no"))
			expect(e.codemodId, e.id).toBeUndefined();
	});

	it("picks the majors in (from, to]", () => {
		expect(migrationsBetween(2, 4).map((m) => m.major)).toEqual([3, 4]);
		expect(migrationsBetween(0, 1).map((m) => m.major)).toEqual([1]);
		expect(migrationsBetween(4, 4)).toEqual([]);
	});

	it("renders MIGRATION.md with before -> after, why and the codemod flag, and the committed file is current", () => {
		const md = migrationMarkdown(all);
		expect(md).toContain("## 3.0.0");
		expect(md).toContain("`v3-grid-columns`");
		expect(md).toContain("**migrate**: partial");
		expect(readFileSync(join(ROOT, "packages/ui/MIGRATION.md"), "utf8")).toBe(md);
	});
});

describe("release policy (#382)", () => {
	it("a major changeset must cite a migration id that exists", () => {
		const ids = new Set(entries.map((e) => e.id));
		const base = '---\n"@codeatlasdev/ui": major\n---\n\n';
		expect(checkChangeset(`${base}Renames X.`, ids)).toContain("Migration:");
		expect(checkChangeset(`${base}Renames X.\n\nMigration: v9-nope`, ids)).toContain("v9-nope");
		expect(checkChangeset(`${base}Renames X.\n\nMigration: v3-grid-columns`, ids)).toBeUndefined();
		expect(checkChangeset('---\n"@codeatlasdev/ui": minor\n---\n\nAdds Y.', ids)).toBeUndefined();
	});

	it("every pending changeset in .changeset/ passes the policy", () => {
		const dir = join(ROOT, ".changeset");
		const ids = new Set(entries.map((e) => e.id));
		// An empty directory is valid: `bun run release` consumes every changeset, and the release commit
		// must still pass the pre-push validate (#641).
		const files = readdirSync(dir).filter((f) => f.endsWith(".md") && f !== "README.md");
		const failures = files
			.map((f) => [f, checkChangeset(readFileSync(join(dir, f), "utf8"), ids)])
			.filter(([, problem]) => problem !== undefined);
		expect(failures).toEqual([]);
	});

	it("every breaking line of a released major links a migration id", () => {
		const log = readFileSync(join(ROOT, "packages/ui/CHANGELOG.md"), "utf8");
		expect(checkChangelog(log, all)).toEqual([]);
		expect(checkChangelog("## 9.0.0\n\n### Major Changes\n\n- abc1234: Breaks.\n", all)).toEqual([
			"9.0.0: major change without a Migration id (abc1234)",
		]);
		// An explicit `Migration: id` in the bullet counts, as long as the id exists.
		expect(
			checkChangelog(
				"## 9.0.0\n\n### Major Changes\n\n- abc1234: Breaks.\n\n  Migration: v3-grid-columns\n",
				all
			)
		).toEqual([]);
	});
});

function project(files: Record<string, string>): string {
	const dir = tmpDir("ca-mig-");
	for (const [p, c] of Object.entries(files)) {
		mkdirSync(dirname(join(dir, p)), { recursive: true });
		writeFileSync(join(dir, p), c);
	}
	return dir;
}

/** Fixture app from the issue: Grid `cols`, `setLocale`, GlassCard, a `.selectable` region, bits-ui. */
const APP = {
	"src/routes/+layout.svelte": `<script lang="ts">
	import { setLocale } from "@codeatlasdev/ui";
	setLocale("pt-BR");
</script>
<slot />
`,
	"src/routes/+page.svelte": `<script lang="ts">
	import { Grid, GlassCard } from "@codeatlasdev/ui";
</script>
<Grid cols={3} gap={16}><GlassCard thickness="thick">a</GlassCard></Grid>
<Grid cols="2fr 1fr" gap={8}><p>b</p></Grid>
<div class="selectable">copy me</div>
`,
	"src/app.css": `.selectable { user-select: text }\ndialog.ca-overlay { color: red }\n.ca-overlay { padding: 0 }\n`,
	"src/lib/pick.ts": `import { Select } from "bits-ui";\n`,
};

function run(opts: Parameters<typeof migrate>[1] = {}, files: Record<string, string> = APP) {
	const dir = project(files);
	const lines: string[] = [];
	const ok = migrate(
		Object.keys(files).map((f) => join(dir, f)),
		{ cwd: dir, write: true, log: (l) => lines.push(l), ...opts }
	);
	return {
		dir,
		ok,
		out: lines.join("\n"),
		read: (f: string) => readFileSync(join(dir, f), "utf8"),
	};
}

describe("migrate --from --to (#382)", () => {
	it("2 -> 4 rewrites Grid, GlassCard and .selectable and reports what it did not touch", () => {
		const r = run({ from: 2, to: 4, report: "json" });
		const page = r.read("src/routes/+page.svelte");
		expect(page).toContain('<Grid columns={3} gap="4">');
		expect(page).toContain('<Card material="glass" elevation={4}>');
		expect(page).toContain('class="ca-selectable"');
		expect(r.read("src/app.css")).toContain(".ca-selectable { user-select: text }");
		const report = JSON.parse(r.out);
		expect(report.from).toBe(2);
		expect(report.to).toBe(4);
		expect(report.changed.length).toBeGreaterThan(0);
		// The template-string Grid is left, with file:line; v2 (.ca-overlay) is outside (2, 4].
		const left = report.left.map(
			(l: { id: string; file: string; line: number }) => `${l.id} ${l.file}:${l.line}`
		);
		expect(left).toContain("v3-grid-columns src/routes/+page.svelte:5");
		expect(left.some((l: string) => l.startsWith("v2-"))).toBe(false);
	});

	it("1 -> 4 also locates the .ca-overlay selectors and the bits-ui import", () => {
		const left = JSON.parse(run({ from: 1, to: 4, report: "json" }).out).left.map(
			(l: { id: string; file: string; line: number }) => `${l.id} ${l.file}:${l.line}`
		);
		expect(left).toContain("v2-modal-overlay-dialog src/app.css:3");
		expect(left).toContain("v2-bits-ui-dependency src/lib/pick.ts:1");
	});

	it("a project already on 3 does not get the 3.0 rewrites or reports", () => {
		const r = run({ from: 3, to: 4, report: "json" });
		expect(r.read("src/routes/+page.svelte")).toContain("<GlassCard");
		expect(r.read("src/routes/+page.svelte")).toContain('class="ca-selectable"');
		const report = JSON.parse(r.out);
		expect(report.left.some((l: { id: string }) => l.id.startsWith("v2-"))).toBe(false);
		expect(report.left.some((l: { id: string }) => l.id.startsWith("v3-"))).toBe(false);
	});

	it("flags setLocale for the 2.x SSR change instead of rewriting the layout", () => {
		const r = run({ from: 1, to: 2, report: "json" });
		const report = JSON.parse(r.out);
		expect(report.left).toContainEqual(
			expect.objectContaining({
				id: "v2-setlocale-i18nprovider",
				file: "src/routes/+layout.svelte",
				line: 3,
			})
		);
		expect(r.read("src/routes/+layout.svelte")).toContain('setLocale("pt-BR")');
	});

	it("1.0 renames NavModule path/sections to basePath/items and leaves NavItem alone (#383)", () => {
		const nav = `import type { NavModule } from "@codeatlasdev/ui";
import { Map } from "lucide-svelte";
export const modules: NavModule[] = [
	{ id: "map", label: "Map", icon: Map, path: "/map", sections: [{ items: [{ id: "a", label: "A", icon: Map, path: "/map/a" }] }] },
];
export const route = { path: "/x", sections: ["a"] };
`;
		const r = run({ from: 0, to: 1, report: "json" }, { "src/nav.ts": nav });
		const out = r.read("src/nav.ts");
		expect(out).toContain(`path: "/map/a"`);
		expect(out).toContain(`basePath: "/map"`);
		expect(out).toContain("items: [{ items:");
		expect(out).toContain(`{ path: "/x", sections: ["a"] }`);
		expect(JSON.parse(r.out).changed).toEqual(["src/nav.ts"]);
	});

	it("--strict exits false when something is left, true when nothing is", () => {
		expect(run({ from: 2, to: 4, strict: true }).ok).toBe(false);
		const clean = run(
			{ from: 2, to: 4, strict: true },
			{
				"src/a.svelte": `<script lang="ts">\n\timport { Stack } from "@codeatlasdev/ui";\n</script>\n<Stack gap={8}>x</Stack>\n`,
			}
		);
		expect(clean.ok).toBe(true);
	});

	it("never says a bare 'Nothing to migrate': it names what it checked", () => {
		const r = run({}, { "src/a.ts": "export const a = 1;\n" });
		expect(r.out).not.toContain("Nothing to migrate");
		expect(r.out).toContain("Nothing to rewrite: checked");
		expect(r.out).toContain("brand-preset-to-preset-definition");
		expect(run({ from: 2, to: 4 }, { "src/a.ts": "export {};\n" }).out).toContain("2 -> 4");
	});

	it("--report md prints a document with the three sections", () => {
		const md = run({ from: 1, to: 4, report: "md" }).out;
		expect(md).toContain("# Migration report 1 -> 4");
		expect(md).toContain("## Rewritten (");
		expect(md).toContain("## Left for you (");
		expect(md).toContain("`src/app.css:3` v2-modal-overlay-dialog");
	});

	it("a line carrying ca-ui-migrated(...) is not reported again", () => {
		const r = run(
			{ from: 1, to: 4, report: "json" },
			{
				"src/a.css":
					".ca-overlay { a: b } /* ca-ui-migrated(v2-modal-overlay-dialog) */\n.ca-overlay { c: d }\n",
			}
		);
		const left = JSON.parse(r.out).left.map((l: { line: number }) => l.line);
		expect(left).toEqual([2]);
	});

	it("without --write it only reports and leaves files byte-identical", () => {
		const r = run({ from: 2, to: 4, write: false });
		expect(r.read("src/routes/+page.svelte")).toBe(APP["src/routes/+page.svelte"]);
		expect(r.out).toContain("would change");
	});

	it('4 -> 5 rewrites variant="text" to ghost and locates NumberField onchange (#1857)', () => {
		const r = run(
			{ from: 4, to: 5, report: "json" },
			{
				"src/a.svelte": `<script lang="ts">\n\timport { Button, IconButton, NumberField } from "@codeatlasdev/ui";\n\timport { Button as Other } from "elsewhere";\n</script>\n<IconButton variant="text" aria-label="Close" onclick={() => n > 1 && close()}><X /></IconButton>\n<Button variant='text' size="sm">More</Button>\n<Button variant="textual">Keep</Button>\n<NumberField label="Limit" onchange={(v) => (limit = v ?? 0)} />\n`,
				"src/b.svelte": `<script>\n\timport { Button } from "some-other-kit";\n</script>\n<Button variant="text">Not ours</Button>\n`,
			}
		);
		const a = r.read("src/a.svelte");
		expect(a).toContain('<IconButton variant="ghost" aria-label="Close"');
		expect(a).toContain("<Button variant='ghost' size=\"sm\">");
		expect(a).toContain('<Button variant="textual">');
		expect(r.read("src/b.svelte")).toContain('<Button variant="text">');
		const left = JSON.parse(r.out).left.map(
			(l: { id: string; line: number }) => `${l.id}:${l.line}`
		);
		expect(left).toContain("v5-numberfield-null:8");
	});

	it("a .selectable rename leaves ca-selectable and other tokens alone", () => {
		const r = run(
			{ from: 3, to: 4 },
			{
				"src/a.svelte": `<div class="a selectable b"></div><div class="ca-selectable"></div><p class="unselectable"></p>\n<style>\n.selectable { a: b }\n.x .selectable * { a: b }\n.unselectable { a: b }\n</style>\n`,
			}
		);
		const out = r.read("src/a.svelte");
		expect(out).toContain('class="a ca-selectable b"');
		expect(out).toContain('class="ca-selectable"');
		expect(out).toContain('class="unselectable"');
		expect(out).toContain(".ca-selectable { a: b }");
		expect(out).toContain(".x .ca-selectable * { a: b }");
		expect(out).toContain(".unselectable { a: b }");
	});
});

// #1798: a behaviour note checked once is acknowledged, so a re-run and `--strict` show only what is still to review.
describe("migrate --ack (#1798)", () => {
	const SEGMENTED = `<script lang="ts">\n\timport { SegmentedControl } from "@codeatlasdev/ui";\n</script>\n`;
	const FILES = {
		"src/a.svelte": `${SEGMENTED}<SegmentedControl items={a} />\n<SegmentedControl items={b} />\n`,
		"src/b.svelte": `${SEGMENTED}<SegmentedControl items={c} />\n<SegmentedControl items={d} />\n`,
	};
	const ID = "v5-segmented-sizing-auto";

	it("groups the left usages per entry: a count and the first three places", () => {
		const r = run({ from: 4, to: 5 }, FILES);
		expect(r.out).toContain(`${ID} (4):`);
		expect(r.out).toContain("src/a.svelte:4, src/a.svelte:5, src/b.svelte:4, … 1 more");
		expect(r.out.split(ID).length - 1).toBe(2); // the group line and the --ack hint
		expect(r.out).toContain(`--ack ${ID}`);
	});

	it("records an acknowledged entry; a re-run hides it and --strict passes", () => {
		const r = run({ from: 4, to: 5, strict: true }, FILES);
		expect(r.ok).toBe(false);
		const files = Object.keys(FILES).map((f) => join(r.dir, f));
		const again = (opts: Parameters<typeof migrate>[1]) => {
			const lines: string[] = [];
			const ok = migrate(files, { cwd: r.dir, log: (l) => lines.push(l), ...opts });
			return { ok, out: lines.join("\n") };
		};
		const ids: string[] = [
			...new Set<string>(
				JSON.parse(again({ from: 4, to: 5, report: "json" }).out).left.map(
					(l: { id: string }) => l.id
				)
			),
		].sort();
		expect(ids).toContain(ID);
		// One entry acknowledged: the rest still fails --strict.
		expect(again({ from: 4, to: 5, strict: true, ack: [ID] }).ok).toBe(false);
		expect(again({ from: 4, to: 5, strict: true, ack: ids }).ok).toBe(true);
		const ack = JSON.parse(readFileSync(join(r.dir, ".codeatlas/migrations-ack.json"), "utf8"));
		expect(ack.acknowledged).toEqual(ids);
		const rerun = again({ from: 4, to: 5, strict: true });
		expect(rerun.ok).toBe(true);
		expect(rerun.out).not.toContain(`${ID} (`);
		expect(rerun.out).toContain(`${ids.length} acknowledged`);
		const json = JSON.parse(again({ from: 4, to: 5, report: "json" }).out);
		expect(json.left).toEqual([]);
		expect(json.acknowledged).toEqual(ids);
	});

	it("refuses an id the registry does not have, and writes nothing", () => {
		const r = run({ from: 4, to: 5, ack: ["v5-nope"] }, FILES);
		expect(r.ok).toBe(false);
		expect(r.out).toContain("v5-nope");
		expect(existsSync(join(r.dir, ".codeatlas/migrations-ack.json"))).toBe(false);
	});
});

describe("dev deprecation warnings cite a migration id (#382)", () => {
	const LIB = join(import.meta.dir, "../../src/lib");
	const ids = new Set(entries.map((e) => e.id));
	const warns: [string, string, string][] = [
		["components/GlassCard/GlassCard.svelte", "glass-card", "v3-glasscard-to-card"],
		["components/GlassSurface/GlassSurface.svelte", "glass-surface", "v3-glasssurface-to-surface"],
		["components/Row/Row.svelte", "row", "v3-row-to-flex"],
		["i18n/state.svelte.ts", "set-locale", "v2-setlocale-i18nprovider"],
	];
	for (const [file, key, id] of warns)
		it(`${key} points at ${id}`, () => {
			const src = readFileSync(join(LIB, file), "utf8");
			expect(ids.has(id)).toBe(true);
			// The message is one string literal that may contain `);`, so read a fixed window from the call.
			const at = src.search(new RegExp(`devWarn\\(\\s*['"\`]${key}['"\`]`));
			const call = at < 0 ? "" : src.slice(at, at + 700);
			expect(call, `devWarn('${key}') in ${file}`).toContain(`migration ${id}`);
		});

	it("every `migration <id>` in a warning exists in the registry", () => {
		const cited: string[] = [];
		const walk = (dir: string) => {
			for (const e of readdirSync(dir, { withFileTypes: true })) {
				const path = join(dir, e.name);
				if (e.isDirectory()) walk(path);
				else if (/\.(svelte|ts)$/.test(e.name) && !/test/.test(e.name))
					for (const m of readFileSync(path, "utf8").matchAll(/migration (v\d+-[a-z0-9-]+)/g))
						cited.push(m[1]);
			}
		};
		walk(LIB);
		expect(cited.length).toBeGreaterThanOrEqual(warns.length);
		for (const id of cited) expect(ids.has(id), id).toBe(true);
	});
});

const SAMPLES: [string, string][] = [
	["v5-date-fields-chosen-locale", '<DateField label="Due" />'],
	["v5-month-heading-case", "<Calendar />"],
	["v5-datepicker-time-value", '<DatePicker label="At" granularity="minute" />'],
	["v5-number-locale-parse", '<NumberField locale="pt-BR" />'],
	["v5-table-cell-numbers", "<SpreadsheetGrid {rows} />"],
	["v5-counts-in-locale", "<PageShell count={12873}>"],
	["v5-kanban-height", "<Kanban {columns} />"],
	["v5-choice-controls-lighter", "<Switch bind:checked />"],
	["v5-checkbox-group-rows", "<CheckboxGroup {options} />"],
	["v5-account-menu-panel", '<AccountMenu name="Ana" />'],
	["v5-crash-boundary", "<AppShellLayout {modules}>"],
	["v5-more-sheet-search", "<NavMoreSheet />"],
	["v5-pane-headings", "<Drawer open>"],
	["v5-paragraph-inherits", "<p>Text</p>"],
	["v5-code-font", "<kbd>K</kbd>"],
	["v5-progress-fill", "<Progress value={1} />"],
	["v5-section-title", '<Section title="Members">'],
	["v5-calm-look-neutral", 'const theme = { look: "calm" };'],
	["v5-contrast-preference", '<Surface material="glass">'],
	["v5-server-errors-logged", "export const handleError = createErrorHandler();"],
	["v5-error-id-shown", "<ErrorPage status={500} />"],
	["v5-toast-look", 'toast.success("Saved");'],
	["v5-toaster-second", "<Toaster />"],
	["v5-chat-thread-list", "<ChatThreadList {threads} />"],
	["v5-press-motion", '<Tabs value="a">'],
	["v5-layout-at-load", "<ResizablePanels sizes={[30, 70]}>"],
	["v5-phone-layout", '<PageShell title="A">'],
	["v5-overlay-fade-out", "<Dialog open>"],
	["v5-status-contrast", 'colors: { success: "#0a0" }'],
	["v5-docs-search", "<DocsShell {nav}>"],
	["v5-no-borrowed-brand", "<AuthLayout>"],
	["v5-chart-without-name", "<LineChart {data} />"],
	["v5-list-retry", "<VirtualList {items} />"],
	["v5-form-schemas", "const form = useForm({ schema });"],
	["v5-email-blocks", "<EmailBuilder bind:blocks />"],
	["v5-release-required-update", "releaseWatch({ url });"],
	["v5-date-separators", "<TimeField />"],
	["v5-sparkline-height", "<Sparkline data={[1]} />"],
	["v5-table-sort-by-value", "<DataTable {columns} {data} sortableHeaders />"],
];

// A minor's behaviour changes are the entries with `since`: a changeset that announces one cannot ship without it.
describe("behaviour changes of a minor", () => {
	const minor = entries.filter((e) => e.since);
	const ids = new Set(entries.map((e) => e.id));
	const changeset = (body: string) => `---\n"@codeatlasdev/ui": minor\n---\n\n${body}`;

	it("a changeset that says Behaviour change must cite an entry", () => {
		for (const line of [
			"Behaviour change: x.",
			"Behaviour: x.",
			"Behavior change: x.",
			"**Behaviour change**: x.",
		])
			expect(checkChangeset(changeset(line), ids)).toContain("Migration:");
		expect(checkChangeset(changeset("Behaviour change: x.\n\nMigration: v5-nope"), ids)).toContain(
			"v5-nope"
		);
		expect(
			checkChangeset(changeset(`Behaviour change: x.\n\nMigration: ${minor[0]?.id}`), ids)
		).toBeUndefined();
	});

	it("puts the date fields first", () => {
		expect(minor[0]?.id).toBe("v5-date-fields-chosen-locale");
	});

	it("finds the code each entry is about", () => {
		for (const [id, code] of SAMPLES) {
			const entry = minor.find((e) => e.id === id);
			expect([id, new RegExp(entry?.detect ?? "$^").test(code)]).toEqual([id, true]);
		}
		expect(
			minor
				.filter((e) => e.detect)
				.map((e) => e.id)
				.sort()
		).toEqual(SAMPLES.map(([id]) => id).sort());
	});

	it("get_migration and migrate list them for the minor, not twice for the major", () => {
		const release = minorBehaviour(all, "5.2.0");
		expect(release.newest).toBe("5.4.0");
		expect(release.behaviour["5.3.0"]?.[0]?.title).toStartWith("v5-date-fields-chosen-locale");
		expect(
			migrationsBetween(4, 5, all)
				.flatMap((m) => m.entries)
				.filter((e) => e.since)
		).toEqual([]);
	});
});
