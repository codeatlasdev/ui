import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import {
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	realpathSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check } from "../../src/cli/check/command.ts";
import { loadCatalog } from "../../src/cli/check/load-catalog.ts";
import { runDoctor } from "../../src/cli/doctor.ts";

// #1621: a SvelteKit app set up by `codeatlas-ui init --write`, with the BUILT package installed as a copy (as npm
// does) and without the optional peer, imports an entry that needs it. The build stops at the import with the peer's
// name and the install command, not with `MISSING_EXPORT ... __vite-optional-peer-dep`. Needs `bun run build`.

const PKG = join(import.meta.dir, "../..");
const built = existsSync(join(PKG, "dist/bin/codeatlas-ui.js"));
const NM = join(PKG, "node_modules");

let root = "";

/** Every package of the library's own node_modules, linked into the app's, but for the ones in `without`. */
function linkModules(into: string, without: string[]) {
	for (const name of readdirSync(NM)) {
		if (name === ".bin" || name === ".cache" || without.includes(name)) continue;
		if (name.startsWith("@")) {
			mkdirSync(join(into, name), { recursive: true });
			for (const sub of readdirSync(join(NM, name)))
				symlinkSync(realpathSync(join(NM, name, sub)), join(into, name, sub));
		} else symlinkSync(realpathSync(join(NM, name)), join(into, name));
	}
}

beforeAll(() => {
	if (!built) return;
	root = mkdtempSync(join(tmpdir(), "ca-peer-build-"));
	const nm = join(root, "node_modules");
	mkdirSync(join(nm, "@codeatlasdev/ui"), { recursive: true });
	cpSync(join(PKG, "dist"), join(nm, "@codeatlasdev/ui/dist"), { recursive: true });
	cpSync(join(PKG, "package.json"), join(nm, "@codeatlasdev/ui/package.json"));
	linkModules(nm, ["echarts", "shiki", "axe-core", "@tanstack"]);
	writeFileSync(
		join(root, "package.json"),
		JSON.stringify({
			name: "peer-fixture",
			type: "module",
			dependencies: { "@codeatlasdev/ui": "*", svelte: "^5", "@sveltejs/kit": "^2" },
		})
	);
	const init = Bun.spawnSync(["bun", join(PKG, "dist/bin/codeatlas-ui.js"), "init", "--write"], {
		cwd: root,
	});
	if (init.exitCode !== 0) throw new Error(`init failed: ${init.stderr}`);
}, 120_000);

afterAll(() => {
	if (root) rmSync(root, { recursive: true, force: true });
});

const page = (importLine: string) =>
	writeFileSync(
		join(root, "src/routes/+page.svelte"),
		`<script>\n\t${importLine}\n</script>\n<h1>x</h1>\n`
	);

async function build() {
	const p = Bun.spawn([join(NM, ".bin/vite"), "build"], {
		cwd: root,
		stdout: "pipe",
		stderr: "pipe",
	});
	const [out, err] = await Promise.all([
		new Response(p.stdout).text(),
		new Response(p.stderr).text(),
	]);
	return { code: await p.exited, text: `${out}\n${err}` };
}

describe.skipIf(!built)("an entry whose optional peer is not installed", () => {
	const CASES = [
		["charts", `import { LineChart } from "@codeatlasdev/ui/charts";`, "echarts"],
		["table", `import { DataTable } from "@codeatlasdev/ui/table";`, "@tanstack/svelte-table"],
		["code", `import { CodeSnippet } from "@codeatlasdev/ui/code";`, "shiki"],
		["markdown", `import { Markdown } from "@codeatlasdev/ui/markdown";`, "shiki"],
		["testing", `import { expectNoA11yViolations } from "@codeatlasdev/ui/testing";`, "axe-core"],
	] as const;

	for (const [name, line, peer] of CASES)
		it(`${name}: the build stops and names ${peer} and the install command`, async () => {
			page(line);
			const r = await build();
			expect(r.code).not.toBe(0);
			expect(r.text).toContain(`needs the optional peer \`${peer}\``);
			expect(r.text).toContain(`bun add ${peer}`);
			expect(r.text).toContain("src/routes/+page.svelte");
			expect(r.text).not.toContain("MISSING_EXPORT");
			expect(r.text).not.toContain("__vite-optional-peer-dep");
		}, 120_000);

	it("doctor and check flag the same import before the build, with file:line and the same fix", async () => {
		page(CASES[0][1]);
		const lines: string[] = [];
		const doctor = runDoctor(root, { log: (l) => lines.push(l) });
		const peer = doctor.findings.find((f) => f.id === "optional-peer");
		expect(peer).toMatchObject({
			level: "error",
			file: "src/routes/+page.svelte",
			line: 2,
			fix: "bun add echarts",
		});
		const out: string[] = [];
		const code = await check(
			{ targets: ["src"], changed: false, format: "json" },
			{
				cwd: root,
				catalog: () => loadCatalog(join(PKG, "dist")),
				out: (t) => out.push(t),
				err: () => {},
			}
		);
		expect(code).toBe(2);
		const found = (JSON.parse(out.join("")) as { findings: { rule: string; fix: string }[] })
			.findings;
		expect(found.filter((f) => f.rule === "optional-peer").map((f) => f.fix)).toEqual([
			"bun add echarts",
		]);
	}, 60_000);

	it("the same app builds once the peer is installed (no false stop)", async () => {
		symlinkSync(realpathSync(join(NM, "echarts")), join(root, "node_modules/echarts"));
		page(CASES[0][1]);
		const r = await build();
		expect(r.text).not.toContain("optional peer");
		expect(r.code).toBe(0);
		const found = JSON.stringify(runDoctor(root, { log: () => {} }).findings);
		expect(found).not.toContain("optional-peer");
		expect(readFileSync(join(root, "src/routes/+page.svelte"), "utf8")).toContain("charts");
	}, 180_000);
});
