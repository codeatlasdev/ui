import { afterAll, describe, expect, it } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SPECS } from "../../src/cli/main/spec/index.ts";

// #2180: an agent reads a report as data. With --json stdout is one document and nothing else, the exit code is the
// one without it, and a run that could not happen leaves stdout empty and says why on stderr.
const PKG = join(import.meta.dir, "../..");
/** The sources over the built manifest (`check` reads it), as the shipped binary runs. */
const MAIN = `import { run } from ${JSON.stringify(join(PKG, "src/cli/main/run.ts"))};
process.exit(await run(process.argv.slice(1), { dist: ${JSON.stringify(join(PKG, "dist"))} }));`;
const app = mkdtempSync(join(tmpdir(), "ca-cli-json-"));
afterAll(() => rmSync(app, { recursive: true, force: true }));
mkdirSync(join(app, "src/lib"), { recursive: true });
const put = (file: string, text: string) => writeFileSync(join(app, file), text);
put(
	"package.json",
	'{"dependencies":{"@codeatlasdev/ui":"5.0.0","svelte":"5.61.1","vite":"8.4.4"}}'
);
put("ui-guard.config.json", '{"rules":{"px":"off"}}');
put(
	"src/App.svelte",
	`<script>
	import { Button, Buton } from "@codeatlasdev/ui";
</script>
<Button className="x" onChange={go}>a</Button>
<!-- ca-ui-workaround(pending: no gap yet) -->
<style>
	.a { color: #ff0000; }
	.ca-x-nope { margin: 0; }
</style>
`
);
put("src/Old.tsx", 'import { Button } from "@/components/ui/button";\n');
put(
	"src/lib/theme.ts",
	'export const theme = { presets: [{ id: "p", color: "#ffff00", colors: { light: { brandFill: "#ffff00", brandContrast: "#ffffff" } } }] };\n'
);

interface Ran {
	code: number;
	out: string;
	err: string;
}
const runs = new Map<string, Promise<Ran>>();
/** Runs the CLI once per command line: a process takes 70 ms alone and seconds on a loaded machine. */
const cli = (...args: string[]): Promise<Ran> => {
	const key = args.join(" ");
	const running = runs.get(key) ?? start(args);
	runs.set(key, running);
	return running;
};
const start = async (args: string[]): Promise<Ran> => {
	const p = Bun.spawn([process.execPath, "-e", MAIN, "--", ...args], {
		cwd: app,
		stdin: "ignore",
		stdout: "pipe",
		stderr: "pipe",
	});
	const [out, err] = await Promise.all([
		new Response(p.stdout).text(),
		new Response(p.stderr).text(),
	]);
	return { code: await p.exited, out, err };
};
const json = async (...args: string[]) => JSON.parse((await cli(...args, "--json")).out);
const SLOW = 30_000;

/** What each command needs to have something to report here; a new command with `--json` must be added. */
const REPORTS: Record<string, string[]> = {
	doctor: ["doctor"],
	theme: ["theme", "check"],
	lint: ["lint"],
	check: ["check"],
	migrate: ["migrate", "--from", "4"],
	component: ["component", "Button"],
	"migrate-react": ["migrate-react"],
	workarounds: ["workarounds", "--strict", "--pending"],
	routes: ["routes"],
	template: ["template"],
};
/** They drive a browser: `compare.test.ts` and the audit tests hold their document. */
const BROWSER = ["compare", "audit"];

describe("codeatlas-ui <command> --json (#2180)", () => {
	it("every command that takes --json is held here", () => {
		const takes = Object.keys(SPECS).filter((name) => SPECS[name]?.options?.json !== undefined);
		expect(takes.sort()).toEqual([...Object.keys(REPORTS), ...BROWSER].sort());
	});

	for (const [name, args] of Object.entries(REPORTS))
		it(
			`${name}: one document, the same exit code`,
			async () => {
				const [data, text] = await Promise.all([cli(...args, "--json"), cli(...args)]);
				expect(JSON.parse(data.out)).toBeObject();
				expect(data.code).toBe(text.code);
			},
			SLOW
		);

	it(
		"carries what the text says",
		async () => {
			const [lint, pending, marks, theme, check, doctor, agents, react] = await Promise.all([
				json("lint"),
				json("workarounds", "--pending"),
				json("workarounds"),
				json("theme", "check"),
				json("check"),
				json("doctor"),
				json("doctor", "--agents"),
				json("migrate-react"),
			]);
			expect(lint.findings).toContainEqual(
				expect.objectContaining({ file: "src/App.svelte", rule: "hex", line: 7 })
			);
			expect(lint.off).toEqual(["px"]);
			expect(pending.markers).toEqual([
				{ file: "src/App.svelte", line: 5, issue: null, state: "pending", reason: "no gap yet" },
			]);
			expect(marks.selectors[0]).toMatchObject({ line: 8, name: "ca-x-nope" });
			expect(theme.issues[0]).toMatchObject({ preset: "p", scheme: "light" });
			expect(check.findings).toContainEqual(expect.objectContaining({ rule: "unknown-component" }));
			expect(doctor.findings[0].fix).toBeString();
			expect(agents.agents[0]).toMatchObject({ agent: "claude", installed: false });
			expect(react.imports[0]).toMatchObject({ file: "src/Old.tsx", line: 1, imported: "Button" });
			expect(react.changed).toEqual(["src/App.svelte"]);
			expect(react.left[0]).toMatchObject({ file: "src/App.svelte", line: 4, prop: "onChange" });
		},
		SLOW
	);

	it(
		"could not run: the reason on stderr, nothing on stdout",
		async () => {
			const lines = [
				["compare", "http://localhost:1", "http://localhost:2"],
				["theme", "check", "--theme", "nope.ts"],
				["lint", "nope"],
				["check", "--baseline"],
			];
			for (const r of await Promise.all(lines.map((args) => cli(...args, "--json")))) {
				expect(r.out).toBe("");
				expect(r.err).not.toBe("");
				expect(r.code).toBeGreaterThan(0);
			}
			// Outside a repository there is nothing to record.
			expect(existsSync(join(app, ".codeatlas"))).toBe(false);
		},
		SLOW
	);
});

// #2755: a pipe takes 64 KB at a time, and an agent reads the binary through one. The shipped file, not the sources.
describe("a report longer than a pipe holds", () => {
	const big = mkdtempSync(join(tmpdir(), "ca-cli-pipe-"));
	afterAll(() => rmSync(big, { recursive: true, force: true }));
	mkdirSync(join(big, "src"));
	writeFileSync(join(big, "package.json"), '{"dependencies":{"@codeatlasdev/ui":"5.0.0"}}');
	// Far more than a pipe and a reader's buffer hold together, so the one that stops early always leaves a write waiting.
	const rules = Array.from({ length: 3000 }, (_, i) => `	.a${i} { color: #ff0000; }`).join("\n");
	writeFileSync(join(big, "src/Big.svelte"), `<p>1</p>\n<style>\n${rules}\n</style>\n`);
	const BIN = join(PKG, "dist/bin/codeatlas-ui.js");
	const sh = async (runtime: string, pipe: string) => {
		const command = `"$0" "$1" check --json | ${pipe}; echo "\n${"$"}{PIPESTATUS[0]}"`;
		const p = Bun.spawn(["bash", "-c", command, runtime, BIN], { cwd: big, stderr: "pipe" });
		const [out, err] = await Promise.all([
			new Response(p.stdout).text(),
			new Response(p.stderr).text(),
		]);
		const at = out.trimEnd().lastIndexOf("\n");
		return { report: out.slice(0, at), code: Number(out.slice(at)), err };
	};

	for (const runtime of ["node", "bun"])
		it(
			`${runtime}: comes out whole, and a reader that stops early is no crash`,
			async () => {
				const [all, head] = await Promise.all([sh(runtime, "cat"), sh(runtime, "head -c 10")]);
				expect(all.report.length).toBeGreaterThan(300_000);
				expect(JSON.parse(all.report).findings).toHaveLength(3000);
				// The code of `check` with findings: a crash on the closed pipe is 1.
				expect([all.code, head.code]).toEqual([2, 2]);
				expect(head.err).not.toContain("EPIPE");
			},
			SLOW
		);
});
