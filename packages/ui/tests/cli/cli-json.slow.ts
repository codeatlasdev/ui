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

const cli = (...args: string[]) => {
	const r = Bun.spawnSync([process.execPath, "-e", MAIN, "--", ...args], { cwd: app });
	return { code: r.exitCode, out: r.stdout.toString(), err: r.stderr.toString() };
};
const json = (...args: string[]) => JSON.parse(cli(...args, "--json").out);

/** What each command needs to have something to report here; a new command with `--json` must be added. */
const REPORTS: Record<string, string[]> = {
	doctor: ["doctor"],
	theme: ["theme", "check"],
	lint: ["lint"],
	check: ["check"],
	migrate: ["migrate"],
	"migrate-react": ["migrate-react"],
	workarounds: ["workarounds", "--strict", "--pending"],
	routes: ["routes"],
};
/** They drive a browser: `compare.test.ts` and the audit tests hold their document. */
const BROWSER = ["compare", "audit"];

describe("codeatlas-ui <command> --json (#2180)", () => {
	it("every command that takes --json is held here", () => {
		const takes = Object.keys(SPECS).filter((name) => SPECS[name]?.options?.json !== undefined);
		expect(takes.sort()).toEqual([...Object.keys(REPORTS), ...BROWSER].sort());
	});

	for (const [name, args] of Object.entries(REPORTS))
		it(`${name}: one document, the same exit code`, () => {
			const data = cli(...args, "--json");
			expect(JSON.parse(data.out)).toBeObject();
			expect(data.code).toBe(cli(...args).code);
		});

	it("carries what the text says", () => {
		const lint = json("lint");
		expect(lint.findings).toContainEqual(
			expect.objectContaining({ file: "src/App.svelte", rule: "hex", line: 7 })
		);
		expect(lint.off).toEqual(["px"]);
		expect(json("workarounds", "--pending").markers).toEqual([
			{ file: "src/App.svelte", line: 5, issue: null, state: "pending", reason: "no gap yet" },
		]);
		expect(json("workarounds").selectors[0]).toMatchObject({ line: 8, name: "ca-x-nope" });
		expect(json("theme", "check").issues[0]).toMatchObject({ preset: "p", scheme: "light" });
		expect(json("check").findings).toContainEqual(
			expect.objectContaining({ rule: "unknown-component" })
		);
		expect(json("doctor").findings[0].fix).toBeString();
		expect(json("doctor", "--agents").agents[0]).toMatchObject({
			agent: "claude",
			installed: false,
		});
		const react = json("migrate-react");
		expect(react.imports[0]).toMatchObject({ file: "src/Old.tsx", line: 1, imported: "Button" });
		expect(react.changed).toEqual(["src/App.svelte"]);
		expect(react.left[0]).toMatchObject({ file: "src/App.svelte", line: 4, prop: "onChange" });
	});

	it("could not run: the reason on stderr, nothing on stdout", () => {
		for (const args of [
			["compare", "http://localhost:1", "http://localhost:2"],
			["theme", "check", "--theme", "nope.ts"],
			["lint", "nope"],
		]) {
			const r = cli(...args, "--json");
			expect(r.out).toBe("");
			expect(r.err).not.toBe("");
			expect(r.code).toBeGreaterThan(0);
		}
	});

	it("check --baseline outside a repository records nothing and says so", () => {
		const r = cli("check", "--baseline", "--json");
		expect(r.err).toContain("git");
		expect(r.out).toBe("");
		expect(r.code).toBe(1);
		expect(existsSync(join(app, ".codeatlas"))).toBe(false);
	});
});
