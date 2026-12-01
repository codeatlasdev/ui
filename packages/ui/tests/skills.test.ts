import { describe, expect, it } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import ts from "typescript";
import {
	buildManifest,
	componentMarkdown,
	NEEDS,
	needTable,
	skillReferences,
	withNeedTable,
} from "../scripts/build-manifest.ts";

/**
 * Mirrors the discovery rules of the `skills` CLI (vercel-labs/skills, src/skills.ts):
 * - a SKILL.md at the root of a container dir (`.agents/skills/`) makes the CLI treat the whole
 *   directory as ONE skill and return early, so its sub-skills are never listed;
 * - every SKILL.md needs YAML frontmatter that parses, with string `name` and `description`
 *   (a parse error silently skips the skill, e.g. an unquoted `description: Use when: x`).
 */
const SKILLS = resolve(import.meta.dir, "../../../.agents/skills");
const EXPECTED = [
	"ca-audit",
	"ca-build-screen",
	"codeatlas-dx",
	"codeatlas-ui",
	"codeatlas-writing",
];

function frontmatter(file: string): Record<string, unknown> {
	const m = readFileSync(file, "utf8").match(/^---\n([\s\S]*?)\n---\n/);
	if (!m) throw new Error(`${file}: no frontmatter`);
	return Bun.YAML.parse(m[1]) as Record<string, unknown>;
}

const dirs = readdirSync(SKILLS, { withFileTypes: true }).filter((e) => e.isDirectory());

/** Every file under `dir`, as paths relative to it with `/` separators. */
const filesUnder = (dir: string): string[] =>
	readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
		e.isDirectory() ? filesUnder(join(dir, e.name)).map((f) => `${e.name}/${f}`) : [e.name]
	);

/** The relative link targets of a markdown text, outside code (a fence or a code span can hold `[a](b)`). */
const relativeLinks = (md: string): string[] =>
	[
		...md
			.replace(/```[\s\S]*?```/g, "")
			.replace(/`[^`\n]*`/g, "")
			.matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g),
	]
		.map((m) => m[1].split("#")[0])
		.filter((t) => t && !/^[a-z][a-z0-9+.-]*:/i.test(t));

describe("agent skills layout (npx skills add codeatlasdev/ui)", () => {
	it("has no SKILL.md at the container root (the CLI would stop at it)", () => {
		expect(existsSync(join(SKILLS, "SKILL.md"))).toBe(false);
	});

	it("exposes exactly the five skills: the three guides and the two commands", () => {
		const names = dirs
			.filter((d) => existsSync(join(SKILLS, d.name, "SKILL.md")))
			.map((d) => frontmatter(join(SKILLS, d.name, "SKILL.md")).name);
		expect(names.sort()).toEqual(EXPECTED);
	});

	it("names every folder after its `name:` frontmatter", () => {
		for (const d of dirs) {
			const file = join(SKILLS, d.name, "SKILL.md");
			if (existsSync(file)) expect(frontmatter(file).name).toBe(d.name);
		}
	});

	it("tells the agent the installed package outranks the skill's reference (#272)", () => {
		const body = readFileSync(join(SKILLS, "codeatlas-ui", "SKILL.md"), "utf8");
		expect(body).toContain("node_modules/@codeatlasdev/ui/dist/components.json");
		expect(body).toMatch(/track the `main` branch/);
	});

	it("has string name and description in every SKILL.md", () => {
		for (const d of dirs) {
			const file = join(SKILLS, d.name, "SKILL.md");
			if (!existsSync(file)) continue;
			const fm = frontmatter(file);
			expect(typeof fm.name).toBe("string");
			expect(typeof fm.description).toBe("string");
		}
	});
});

/**
 * The skill linter (#1585, ADR 0004 §5). A skill is a process an agent reads, so it is kept small and
 * navigable: a short router, playbooks and references one level under it, links that resolve.
 */
const MAX_ROUTER_LINES = 250;
const MAX_DESCRIPTION = 220; // Claude Code lists a skill by its first ~220 characters; past that only the name shows
/**
 * The largest file an agent can read whole, about 25k tokens. Measured on 2026-12-01: the largest file is
 * references/rules.md (58 KB, 105 rules; every new rule adds about 0.5 KB), then demos.md (31 KB); the rest are under
 * 55 KB. The API.md this replaced was 1.09 MB, which no agent read whole.
 */
const MAX_FILE_BYTES = 100_000;

describe("skill linter", () => {
	const skillDirs = dirs.filter((d) => existsSync(join(SKILLS, d.name, "SKILL.md")));

	it("keeps every SKILL.md at 250 lines or fewer", () => {
		for (const d of skillDirs) {
			const lines = readFileSync(join(SKILLS, d.name, "SKILL.md"), "utf8").split("\n").length;
			expect(lines, `${d.name}/SKILL.md`).toBeLessThanOrEqual(MAX_ROUTER_LINES);
		}
	});

	it("starts every description with 'Use when' and keeps it to 220 characters", () => {
		for (const d of skillDirs) {
			const description = String(frontmatter(join(SKILLS, d.name, "SKILL.md")).description);
			expect(description.startsWith("Use when"), `${d.name}: ${description}`).toBe(true);
			expect(description.length, `${d.name} description length`).toBeLessThanOrEqual(
				MAX_DESCRIPTION
			);
		}
	});

	it("names the verbs of the work in the codeatlas-ui description (the listing is all an agent sees)", () => {
		const description = String(frontmatter(join(SKILLS, "codeatlas-ui", "SKILL.md")).description);
		for (const verb of ["build", "review", "polish", "fix"]) expect(description).toContain(verb);
		expect(description).toContain("@codeatlasdev/ui");
	});

	it("allows exactly name and description in the frontmatter", () => {
		for (const d of skillDirs)
			expect(Object.keys(frontmatter(join(SKILLS, d.name, "SKILL.md"))).sort(), d.name).toEqual([
				"description",
				"name",
			]);
	});

	it("resolves every relative link in every markdown file of a skill", () => {
		const broken: string[] = [];
		for (const d of skillDirs)
			for (const f of filesUnder(join(SKILLS, d.name)).filter((x) => x.endsWith(".md"))) {
				const file = join(SKILLS, d.name, f);
				for (const target of relativeLinks(readFileSync(file, "utf8")))
					if (!existsSync(resolve(dirname(file), target)))
						broken.push(`${d.name}/${f} -> ${target}`);
			}
		expect(broken).toEqual([]);
	});

	it("keeps the codeatlas-ui layout one level deep: SKILL.md, playbooks/, references/", () => {
		const layout = filesUnder(join(SKILLS, "codeatlas-ui")).filter(
			(f) =>
				f !== "SKILL.md" &&
				!/^(playbooks|references)\/[^/]+\.md$/.test(f) &&
				!/^references\/(components|exports)\/[^/]+\.md$/.test(f)
		);
		expect(layout).toEqual([]);
	});

	it("links every playbook and reference from SKILL.md, and every per-component file from its index", () => {
		const root = join(SKILLS, "codeatlas-ui");
		const linked = new Set(
			relativeLinks(readFileSync(join(root, "SKILL.md"), "utf8")).map((t) => t.replace(/^\.\//, ""))
		);
		const top = filesUnder(root).filter((f) => /^(playbooks|references)\/[^/]+\.md$/.test(f));
		expect(top.filter((f) => !linked.has(f))).toEqual([]);
		for (const dir of ["components", "exports"]) {
			const indexFile = join(root, `references/${dir}.md`);
			expect(existsSync(indexFile), `references/${dir}.md exists`).toBe(true);
			const index = relativeLinks(readFileSync(indexFile, "utf8")).map((t) =>
				join("references", t)
			);
			const files = filesUnder(join(root, "references", dir)).map((f) => `references/${dir}/${f}`);
			expect(
				files.filter((f) => !index.includes(f)),
				`${dir} index`
			).toEqual([]);
		}
	});

	it("has no file over the size cap, so an agent can read any file whole", () => {
		const big: string[] = [];
		for (const d of skillDirs)
			for (const f of filesUnder(join(SKILLS, d.name))) {
				const size = statSync(join(SKILLS, d.name, f)).size;
				if (size > MAX_FILE_BYTES) big.push(`${d.name}/${f} ${size}`);
			}
		expect(big).toEqual([]);
	});
});

describe("codeatlas-ui router", () => {
	const doc = readFileSync(join(SKILLS, "codeatlas-ui/SKILL.md"), "utf8");

	it("has Start here with the definition of done (ADR 0004 §4)", () => {
		expect(doc).toContain("## Start here");
		for (const word of ["check_svelte", "audit_screen", "3 rounds", "fewer findings"])
			expect(doc, word).toContain(word);
	});

	it("links the four playbooks", () => {
		const links = relativeLinks(doc);
		for (const p of ["build-screen", "critique", "polish", "states"])
			expect(links, p).toContain(`./playbooks/${p}.md`);
	});

	it("has a Thought | Reality table of 10 to 15 rows", () => {
		const at = doc.indexOf("| Thought | Reality |");
		expect(at).toBeGreaterThan(-1);
		const rows = doc
			.slice(at)
			.split("\n")
			.slice(2)
			.filter((l, i, all) => l.startsWith("|") && all.slice(0, i).every((x) => x.startsWith("|")));
		expect(rows.length).toBeGreaterThanOrEqual(10);
		expect(rows.length).toBeLessThanOrEqual(15);
	});

	it("has a generated Need -> Component block", () => {
		expect(doc).toMatch(
			/<!-- generated:need-to-component[^>]*-->[\s\S]*<!-- \/generated:need-to-component -->/
		);
	});
});

describe("codeatlas-ui playbooks", () => {
	const read = (name: string) => {
		const file = join(SKILLS, "codeatlas-ui/playbooks", name);
		expect(existsSync(file), `playbooks/${name} exists`).toBe(true);
		return readFileSync(file, "utf8");
	};

	it("build-screen walks the steps and ends with the fixed summary", () => {
		const doc = read("build-screen.md");
		for (const word of ["Screen", "states.md", "check_svelte", "audit_screen", "R$ 1.234.567,89"])
			expect(doc, word).toContain(word);
		for (const heading of ["Made", "Decisions", "Checked", "Left open"])
			expect(doc, heading).toContain(`**${heading}**`);
	});

	it("critique has the review and refine modes and the proof gate", () => {
		const doc = read("critique.md");
		for (const word of [
			"review",
			"refine",
			"rule",
			"measured value",
			"blocks",
			"slows",
			"careless",
		])
			expect(doc.toLowerCase(), word).toContain(word.toLowerCase());
	});

	it("states.md and polish.md exist and are not stubs", () => {
		expect(read("states.md").split("\n").length).toBeGreaterThan(30);
		expect(read("polish.md").split("\n").length).toBeGreaterThan(20);
	});
});

/** Forward slashes: the compiler host sees them on every OS, and `\` would escape in a TS string. */
const posix = (path: string) => path.replaceAll("\\", "/");

/** Type-check `source` as a virtual file inside packages/ui (strict, so imports resolve like the repo's). */
function typeErrors(name: string, source: string): string[] {
	const file = posix(join(resolve(import.meta.dir, ".."), name));
	const host = ts.createCompilerHost({});
	const read = host.readFile.bind(host);
	host.readFile = (f) => (f === file ? source : read(f));
	const fileExists = host.fileExists.bind(host);
	host.fileExists = (f) => f === file || fileExists(f);
	const getSource = host.getSourceFile.bind(host);
	host.getSourceFile = (f, lang, ...rest) =>
		f === file ? ts.createSourceFile(f, source, lang, true) : getSource(f, lang, ...rest);
	const program = ts.createProgram(
		[file],
		{
			strict: true,
			noEmit: true,
			skipLibCheck: true,
			allowImportingTsExtensions: true,
			moduleResolution: ts.ModuleResolutionKind.Bundler,
			module: ts.ModuleKind.ESNext,
			target: ts.ScriptTarget.ESNext,
		},
		host
	);
	return ts
		.getPreEmitDiagnostics(program, program.getSourceFile(file))
		.map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n"));
}

describe("codeatlas-ui references/appshell.md", () => {
	const doc = readFileSync(join(SKILLS, "codeatlas-ui/references/appshell.md"), "utf8");
	const block = doc.match(/```ts\n([\s\S]*?)```/)?.[1] ?? "";

	it("type-checks its NavModule example against the published types", () => {
		const root = resolve(import.meta.dir, "..");
		const types = posix(join(root, "src/lib/components/AppShell/types.ts"));
		// `@codeatlasdev/ui` resolves to the AppShell types; the icon package stays a stub.
		const icons = (block.match(/import \{([^}]*)\} from '@lucide\/svelte';/)?.[1] ?? "")
			.split(",")
			.map((s) => s.trim())
			.filter(Boolean);
		const source = block
			.replace("'@codeatlasdev/ui'", `'${types.replace(/\.ts$/, "")}'`)
			.replace(/import \{[^}]*\} from '@lucide\/svelte';/, "")
			.concat(
				`\ndeclare const ${icons.map((i) => `${i}: NavModule['icon']`).join(", ")};\nexport {};\n`
			);
		expect(typeErrors("__appshell_doc__.ts", source)).toEqual([]);
	});

	it("uses basePath/items, never path/sections, on a module", () => {
		expect(block).toContain("basePath:");
		expect(block).not.toMatch(/sections\s*:/);
	});
});

describe("codeatlas-ui references/setup.md and references/actions.md", () => {
	const doc = readFileSync(join(SKILLS, "codeatlas-ui/references/setup.md"), "utf8");
	const blocks = [...doc.matchAll(/```(\w+)\n([\s\S]*?)```/g)].map((m) => ({
		lang: m[1],
		code: m[2],
	}));
	const viteBlock =
		blocks.find((b) => b.lang === "ts" && b.code.includes("caThemePlugin"))?.code ?? "";

	it("lists every table row once (a rebase can merge a row in twice, #1514)", () => {
		const rows = doc.split("\n").filter((l) => /^\| `[^`]+` \|/.test(l));
		expect(rows.filter((r, i) => rows.indexOf(r) !== i)).toEqual([]);
	});

	it("passes the shared theme to caThemePlugin and caThemeHandle in the setup block", () => {
		// Agents copy this block, so a bare caThemePlugin()/caThemeHandle() ships the default brand.
		expect(viteBlock).toMatch(/caThemePlugin\(theme\)/);
		expect(viteBlock).toMatch(/caThemeHandle\(theme\)/);
		expect(viteBlock).not.toMatch(/caTheme(?:Plugin|Handle)\(\s*\)/);
	});

	it("type-checks the theme object against ThemeOptions and the plugin/handle signatures", () => {
		const themeFile = viteBlock.match(/\/\/ src\/lib\/theme\.ts[\s\S]*?\n\};\n/)?.[0] ?? "";
		expect(themeFile).toContain("ThemeOptions");
		const lib = posix(join(resolve(import.meta.dir, ".."), "src/lib"));
		// The snippet imports from the package root and from /vite: resolve both to the source, never to dist/.
		const source = `${themeFile.replaceAll(/'@codeatlasdev\/ui(?:\/vite)?'/g, `'${lib}/theme-script.ts'`)}
import { caThemePlugin } from '${lib}/vite-plugin.ts';
import { caThemeHandle } from '${lib}/kit/theme-handle.ts';
caThemePlugin(theme);
caThemeHandle(theme);
`;
		expect(typeErrors("__skill_setup__.ts", source)).toEqual([]);
		// The check bites: a typo'd option must be reported.
		const bad = source.replace("defaultScheme:", "defaultSchemeX:");
		expect(typeErrors("__skill_setup__.ts", bad)).not.toEqual([]);
	}, 60_000);

	it("imports the theme with the .ts extension (Vite native config loader)", () => {
		expect(viteBlock).toMatch(/import \{ theme \} from ['"]\.\/src\/lib\/theme\.ts['"]/);
	});

	it("mentions every export of @codeatlasdev/ui/actions", () => {
		const actions = readFileSync(join(SKILLS, "codeatlas-ui/references/actions.md"), "utf8");
		const barrel = readFileSync(resolve(import.meta.dir, "../src/lib/actions/index.ts"), "utf8");
		const exports = [...barrel.matchAll(/export \{([^}]*)\}/g)]
			.flatMap((m) => m[1].split(","))
			.map((s) => s.trim())
			.filter(Boolean);
		expect(exports).toContain("primeKeyboard");
		const missing = exports.filter((name) => !new RegExp(`\\b${name}\\b`).test(actions));
		expect(missing).toEqual([]);
	});
});

describe("generated skill references are up to date (#1585)", () => {
	const root = join(SKILLS, "codeatlas-ui");
	const manifest = buildManifest();
	const files = skillReferences(manifest);
	const regen = "run: bun run --cwd packages/ui manifest -- --skill";

	it("has one file per component and one per export group, as the manifest builds them", () => {
		expect(Object.keys(files).filter((f) => f.startsWith("references/components/"))).toHaveLength(
			manifest.components.length
		);
		for (const [name, body] of Object.entries(files)) {
			expect(existsSync(join(root, name)), `${name} exists. ${regen}`).toBe(true);
			expect(readFileSync(join(root, name), "utf8"), `${name}. ${regen}`).toBe(body);
		}
	});

	it("keeps no stale file in the directories the generator owns", () => {
		for (const dir of ["components", "exports"]) {
			const onDisk = filesUnder(join(root, "references", dir)).map((f) => `references/${dir}/${f}`);
			expect(
				onDisk.filter((f) => !(f in files)),
				regen
			).toEqual([]);
		}
	});

	it("writes every prop of every component into its file", () => {
		for (const c of manifest.components) {
			const md = componentMarkdown(c);
			for (const p of c.props)
				expect(md, `${c.name}.${p.name}`).toContain(`\`${p.name}${p.optional ? "?" : ""}\``);
		}
	});

	it("rewrites the Need -> Component block of SKILL.md from the manifest", () => {
		const router = readFileSync(join(root, "SKILL.md"), "utf8");
		expect(withNeedTable(router, needTable(manifest)), regen).toBe(router);
	});

	it("names only components that exist, each once, in the hand map", () => {
		const names = new Set(manifest.components.map((c) => c.name));
		expect(NEEDS.flatMap((n) => n.use).filter((n) => !names.has(n))).toEqual([]);
		expect(NEEDS.map((n) => n.need).filter((n, i, all) => all.indexOf(n) !== i)).toEqual([]);
	});

	it("pairs the rules' fixes with the code pairs in incorrect-correct.md", () => {
		const md = readFileSync(join(root, "references/incorrect-correct.md"), "utf8");
		expect(md).toContain("<!-- ✗ Manual flex wrapper -->");
		expect(md).toContain("| `target-size` |");
	});

	it("leaves no mention of the removed API.md or the old companion file names in a skill", () => {
		const stale =
			/API\.md|\bLAYOUT\.md|\bPAGE-TEMPLATES\.md|\bAPPSHELL\.md|\bCOMPONENTS\.md|\bDEMOS\.md|\bANTIPATTERNS\.md/;
		const bad: string[] = [];
		for (const d of dirs)
			for (const f of filesUnder(join(SKILLS, d.name)).filter((x) => x.endsWith(".md")))
				if (stale.test(readFileSync(join(SKILLS, d.name, f), "utf8"))) bad.push(`${d.name}/${f}`);
		expect(bad).toEqual([]);
	});
});
