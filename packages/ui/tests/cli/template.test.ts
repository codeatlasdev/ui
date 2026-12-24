// `codeatlas-ui template`: built from the screens of the site, then written into an app by the real command.
import { afterAll, beforeAll, describe, expect, it, spyOn } from "bun:test";
import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { join, posix } from "node:path";
import { buildTemplates } from "../../scripts/templates.ts";
import { run } from "../../src/cli/main/run.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp.ts";

afterAll(cleanTmp);

const SITE_SRC = join(import.meta.dir, "../../../../site/src").replaceAll("\\", "/");
const catalog = buildTemplates(SITE_SRC);
let dist: string;
beforeAll(() => {
	dist = tmpDir("ca-template-dist-");
	writeFileSync(join(dist, "templates.json"), JSON.stringify(catalog));
});

function app(deps: Record<string, string>): string {
	const root = tmpDir("ca-template-app-");
	writeFileSync(join(root, "package.json"), JSON.stringify({ dependencies: deps }));
	return root;
}
const kit = () => app({ "@sveltejs/kit": "^2.0.0" });

async function cli(...argv: string[]) {
	let out = "";
	const spies = [
		spyOn(console, "log").mockImplementation((...a) => {
			out += `${a.join(" ")}\n`;
		}),
		...[process.stdout, process.stderr].map((s) =>
			spyOn(s, "write").mockImplementation((chunk) => {
				out += String(chunk);
				return true;
			})
		),
	];
	try {
		return { code: await run(["template", ...argv], { dist }), out };
	} finally {
		for (const s of spies) s.mockRestore();
	}
}
const plan = async (root: string, ...argv: string[]) =>
	JSON.parse((await cli(...argv, "--dir", root, "--json")).out);
const paths = (report: { files: { path: string }[] }) => report.files.map((f) => f.path);
const read = (root: string, path: string) => readFileSync(join(root, path), "utf8");

describe("the files of every template", () => {
	it("imports only what comes with it, and keeps no address of the site", () => {
		for (const t of catalog.templates) {
			for (const [file, at] of Object.entries(t.files)) {
				const code = catalog.sources[at];
				if (file.endsWith(".svelte")) expect(code).toContain('<script lang="ts">');
				for (const [, spec] of code.matchAll(/(?:from|^\s*import)\s+["']([.~][^"']*)["']/gm)) {
					const to = posix.join(posix.dirname(file), spec);
					const found = [to, `${to}.ts`].some((p) => p in t.files);
					expect(found ? "" : `${t.name}: ${file} imports ${spec}`).toBe("");
				}
				expect(/["'`]\/templates\/|Back to templates/.test(code) ? `${t.name}: ${file}` : "").toBe(
					""
				);
			}
			for (const route of t.routes) expect(t.files).toHaveProperty([route.component]);
		}
	});
});

describe("codeatlas-ui template", () => {
	it("writes nothing without --write", async () => {
		const root = kit();
		const report = await plan(root, "mesa");
		expect(paths(report)).toContain("src/routes/mesa/+page.svelte");
		expect(existsSync(join(root, "src"))).toBe(false);
		expect(read(root, "package.json")).not.toContain("@codeatlasdev/ui");
	});

	it("writes a SvelteKit page that reads the screen through #lib, and changes nothing the second time", async () => {
		const root = kit();
		expect((await cli("mesa", "--dir", root, "--write")).code).toBe(0);
		expect(read(root, "src/routes/mesa/+page.svelte")).toContain(
			'"#lib/templates/mesa/Screen.svelte"'
		);
		expect(read(root, "src/lib/templates/mesa/mesa/theme.ts")).toContain("@codeatlasdev/ui/vite");
		expect(JSON.parse(read(root, "package.json")).imports["#lib/*"]).toBe("./src/lib/*");
		const again = await plan(root, "mesa", "--write");
		expect(again.files.filter((f: { status: string }) => f.status !== "same")).toEqual([]);
	});

	it("writes an Astro page that reads the screen by a relative path", async () => {
		const root = app({ astro: "^7.0.0" });
		await cli("app-users-new", "--dir", root, "--write");
		const page = read(root, "src/pages/app/users/new.astro");
		expect(page).toContain('"../../../lib/templates/app-users-new/Screen.svelte"');
		expect(page).toContain("client:load pathname=");
		expect(read(root, "src/lib/templates/app-users-new/torra/theme.ts")).toContain(
			"@codeatlasdev/ui/astro"
		);
		expect(JSON.parse(read(root, "package.json")).imports).toBeUndefined();
	});

	it("leaves a file of yours alone, says so, and replaces it only with --force", async () => {
		const root = kit();
		const mine = "src/routes/mesa/+page.svelte";
		mkdirSync(join(root, "src/routes/mesa"), { recursive: true });
		writeFileSync(join(root, mine), "<p>mine</p>\n");
		const first = await cli("mesa", "--dir", root, "--write", "--json");
		expect(JSON.parse(first.out).skipped).toEqual([mine]);
		expect(first.code).toBe(1);
		expect(read(root, mine)).toBe("<p>mine</p>\n");
		expect(existsSync(join(root, "src/lib/templates/mesa/Screen.svelte"))).toBe(true);
		expect((await cli("mesa", "--dir", root, "--write", "--force")).code).toBe(0);
		expect(read(root, mine)).toContain("<Screen />");
	});

	it("brings the sign-in with a screen behind it, and names the screens it links to", async () => {
		const report = await plan(kit(), "admin-dashboard");
		expect(paths(report)).toContain("src/routes/admin/sign-in/+page.svelte");
		expect(paths(report)).not.toContain(
			"src/lib/templates/admin-dashboard/_shared/ReportsScreen.svelte"
		);
		expect(report.packages).toContain("echarts");
		expect(report.next.join("\n")).toContain("admin-users");
	});

	it("takes a second screen behind the same sign-in without calling its page yours", async () => {
		const root = kit();
		await cli("admin-dashboard", "--dir", root, "--write");
		for (const name of ["admin-users", "admin-sign-in"]) {
			const { code, out } = await cli(name, "--dir", root, "--write", "--json");
			expect({ name, code, skipped: JSON.parse(out).skipped }).toEqual({
				name,
				code: 0,
				skipped: [],
			});
		}
		expect(read(root, "src/routes/admin/sign-in/+page.svelte")).toContain("admin-dashboard");
	});

	it("names the closest template for a wrong name, and the list command", async () => {
		const { code, out } = await cli("mesaa", "--dir", kit());
		expect(code).toBe(1);
		expect(out).toContain("Did you mean mesa?");
		expect(out).toContain("bunx @codeatlasdev/ui template");
	});

	it("never writes outside the project: a path that climbs, is absolute, names a drive or runs through a link", async () => {
		const outside = tmpDir("ca-template-outside-");
		const hostile = tmpDir("ca-template-hostile-");
		const good = catalog.templates.find((t) => t.name === "mesa") as (typeof catalog.templates)[0];
		const run1 = (root: string, files: Record<string, number>) => {
			writeFileSync(
				join(hostile, "templates.json"),
				JSON.stringify({ sources: catalog.sources, templates: [{ ...good, files }] })
			);
			return run(["template", "mesa", "--dir", root, "--write", "--force"], { dist: hostile });
		};
		const quiet = spyOn(process.stderr, "write").mockImplementation(() => true);
		try {
			const climb = "../../../../../escaped.ts";
			for (const path of [climb, "a/../../b.ts", "/etc/x.ts", "C:/x.ts", "a\\..\\..\\x.ts"]) {
				const root = kit();
				expect(await run1(root, { ...good.files, [path]: 0 })).toBe(1);
				expect(existsSync(join(root, "src"))).toBe(false);
			}
			const linked = kit();
			symlinkSync(outside, join(linked, "src"), "dir");
			expect(await run1(linked, good.files)).toBe(1);
			const dangling = kit();
			mkdirSync(join(dangling, "src/routes/mesa"), { recursive: true });
			symlinkSync(join(outside, "gone.svelte"), join(dangling, "src/routes/mesa/+page.svelte"));
			expect(await run1(dangling, good.files)).toBe(1);
			expect(readdirSync(outside)).toEqual([]);
			expect(await run1(kit(), { "x.ts": 9999 })).toBe(1);
			writeFileSync(join(hostile, "templates.json"), "<html>not found</html>");
			expect(await run(["template", "mesa", "--dir", kit()], { dist: hostile })).toBe(1);
		} finally {
			quiet.mockRestore();
		}
	});

	it("refuses a folder that is neither SvelteKit nor Astro, and lists from anywhere", async () => {
		const root = app({ vite: "^8.0.0", svelte: "^5.0.0" });
		expect((await cli("mesa", "--dir", root)).code).toBe(1);
		const list = JSON.parse((await cli("--json")).out).templates;
		expect(list.map((t: { name: string }) => t.name)).toContain("auth-sign-in");
	});
});
