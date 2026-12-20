import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

// check_svelte and get_rules over the real stdio server: needs `bun run build` (dist/bin + the manifests).
afterAll(cleanTmp);

const bin = join(import.meta.dir, "../dist/bin/ca-ui-mcp.js");
const built = existsSync(bin) && existsSync(join(import.meta.dir, "../dist/components.json"));

const BAD = `<script lang="ts">
  import { Button, Buton } from "@codeatlasdev/ui";
</script>
<Button varient="filled" onclick={() => {}}>{m.save}</Button>
`;
const FIXED = BAD.replace("Button, Buton", "Button").replace("varient", "variant");

describe.skipIf(!built)("ca-ui-mcp check_svelte and get_rules (#1583)", () => {
	const cwd = tmpDir("ca-mcp-check-");
	mkdirSync(join(cwd, "src"));
	writeFileSync(join(cwd, "src/Bad.svelte"), BAD);
	writeFileSync(join(cwd, "src/Good.svelte"), FIXED);
	const client = new Client({ name: "test", version: "0.0.0" });
	beforeAll(async () => {
		await client.connect(new StdioClientTransport({ command: "node", args: [bin], cwd }));
	}, 20_000);
	afterAll(() => client.close());

	const call = async (name: string, args: Record<string, unknown> = {}) => {
		const res = (await client.callTool({ name, arguments: args })) as {
			isError?: boolean;
			content: { text: string }[];
		};
		return { error: res.isError === true, text: res.content[0]?.text ?? "" };
	};

	it("lists both tools", async () => {
		const names = (await client.listTools()).tools.map((t) => t.name);
		expect(names).toContain("check_svelte");
		expect(names).toContain("get_rules");
	});

	it("check_svelte fails a source with a nonexistent prop and an unknown component, naming the real ones", async () => {
		const { error, text } = await call("check_svelte", { source: BAD, file: "Screen.svelte" });
		expect(error).toBe(false);
		expect(text).toContain(
			"Screen.svelte:2:20 unknown-component: `Buton` is not exported by `@codeatlasdev/ui` (Did you mean `Button`?"
		);
		expect(text).toContain(
			"Screen.svelte:4:9 unknown-prop: `Button` has no prop `varient` (Use `variant`.)"
		);
		expect(text).toContain("Fix only what is named");
	});

	it("check_svelte passes the corrected source", async () => {
		expect(await call("check_svelte", { source: FIXED })).toEqual({ error: false, text: "✓ pass" });
	});

	it("check_svelte reads a path relative to the working directory", async () => {
		expect((await call("check_svelte", { path: "src/Bad.svelte" })).text).toContain(
			"src/Bad.svelte:4:9 unknown-prop"
		);
		expect((await call("check_svelte", { path: "src/Good.svelte" })).text).toBe("✓ pass");
	});

	it("check_svelte says so when it cannot check, and wants exactly one of source and path", async () => {
		const parse = await call("check_svelte", { source: "<div>\n<Button\n" });
		expect(parse.error).toBe(true);
		expect(parse.text).toContain("could not check");
		expect((await call("check_svelte", { path: "src/missing.svelte" })).error).toBe(true);
		const neither = await call("check_svelte", {});
		expect(neither.error).toBe(true);
		expect(neither.text).toContain("exactly one of `source`");
		expect((await call("check_svelte", { source: FIXED, path: "src/Bad.svelte" })).error).toBe(
			true
		);
	});

	it("get_rules returns one rule with its reason, fix and how well it is backed", async () => {
		const { error, text } = await call("get_rules", { id: "unknown-prop" });
		expect(error).toBe(false);
		expect(text).toContain("## `unknown-prop`: A component receives only props it declares");
		expect(text).toMatch(/Severity: error\. Checkable by: static\. Strength: heuristic\./);
		expect(text).toContain("Why:");
		expect(text).toContain("Fix:");
		const touch = await call("get_rules", { id: "target-size-min" });
		expect(touch.error).toBe(true);
	});

	it("get_rules searches by words, lists everything without arguments, and names near ids", async () => {
		const found = await call("get_rules", { query: "literal color" });
		expect(found.text).toContain("`literal-color`");
		expect(found.text).toContain("Fix: Use a `--ca-*` color token.");
		const all = await call("get_rules");
		expect(all.text).toMatch(/^\d+ rules;/);
		expect(all.text).toContain("- unknown-component:");
		expect(all.text).toContain("- part-override:");
		const near = await call("get_rules", { id: "unknown" });
		expect(near.error).toBe(true);
		expect(near.text).toContain("unknown-component");
		expect((await call("get_rules", { query: "zzzqqq" })).error).toBe(true);
	});
});
