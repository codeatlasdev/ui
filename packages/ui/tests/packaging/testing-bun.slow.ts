import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const PKG = join(import.meta.dir, "../..");
// Inside the package, so `svelte` and happy-dom resolve as in an app.
const app = mkdtempSync(join(PKG, ".testing-bun-"));
afterAll(() => rmSync(app, { recursive: true, force: true }));

const files = {
	"bunfig.toml": `[test]\npreload = [${JSON.stringify(join(PKG, "src/lib/testing/bun.ts"))}]\n`,
	"count.svelte.ts": `export const counter = () => {
	let n = $state(0);
	return { get n() { return n; }, add: () => n++ };
};
`,
	"Hello.svelte": `<script lang="ts">
	import { counter } from "./count.svelte.ts";
	let { name }: { name: string } = $props();
	const c = counter();
	let seen = $state(0);
	$effect(() => { seen = c.n; });
</script>
<button onclick={c.add}>{name} {seen}</button>
`,
	"hello.test.ts": `import { expect, it } from "bun:test";
import { flushSync } from "svelte";
import { render } from ${JSON.stringify(join(PKG, "src/lib/testing/render.ts"))};
import Hello from "./Hello.svelte";

it("mounts with state and effects on a DOM, with Bun's own fetch", async () => {
	const { container } = render(Hello, { name: "Ana" });
	const button = container.querySelector("button")!;
	button.click();
	flushSync();
	expect(button.textContent).toBe("Ana 1");
	const server = Bun.serve({ port: 0, fetch: () => new Response("ok") });
	const response = await fetch(server.url);
	expect(response).toBeInstanceOf(Response);
	expect(await response.text()).toBe("ok");
	server.stop(true);
});

it("reads a form, and Bun can send it", async () => {
	document.body.innerHTML = '<form><input name="a" value="1"><input name="b" type="checkbox" checked></form>';
	const data = new FormData(document.querySelector("form")!);
	expect([...data]).toEqual([["a", "1"], ["b", "on"]]);
	expect(await new Response(data).text()).toContain('name="a"');
	expect(await new Response(new URLSearchParams("c=2")).formData()).toBeInstanceOf(FormData);
});

it("starts from an empty page", () => expect(document.body.innerHTML).toBe(""));
`,
};

describe("testing/bun preload (#2663)", () => {
	it("is all a bun test project needs to mount a component", () => {
		for (const [name, text] of Object.entries(files)) writeFileSync(join(app, name), text);
		const run = Bun.spawnSync([process.execPath, "test"], { cwd: app });
		expect(run.stderr.toString()).toContain("3 pass");
		expect(run.exitCode).toBe(0);
	});
});
