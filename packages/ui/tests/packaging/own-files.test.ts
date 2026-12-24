import { describe, expect, it } from "bun:test";
import { parseAst } from "vite";
import {
	fromOwnFiles,
	type Home,
	type Parse,
	packageHomes,
} from "../../src/lib/integrations/own-files.ts";

const parse: Parse = (code, { lang }) => parseAst(code, { lang });
const UI = "@codeatlasdev/ui";

describe("packageHomes (#2781)", () => {
	const files: Record<string, string> = {
		"/ui/index.js": `export { default as Button } from "./Button.svelte";
export { default as Scene, SCENES } from "./Scene.svelte";
export { toast as notify } from "./stores/index.js";
export * from "./utils.js";
export * from "outside";
import { hidden } from "./hidden.js";
export const VERSION = "1";
export { hidden };`,
		"/ui/stores/index.js": `export { toast } from "./toast.svelte.js";`,
		"/ui/stores/toast.svelte.js": "let list = $state([]); export const toast = { list };",
		"/ui/utils.js": "export function clamp() {} export class Box {} export const A = 1, B = 2;",
	};
	const homes = packageHomes(parse, async (file) => files[file] ?? "");

	it("follows a name to the file that declares it, through every barrel", async () => {
		expect(Object.fromEntries(await homes("/ui/index.js"))).toEqual({
			Button: { file: "/ui/Button.svelte", name: "default" },
			Scene: { file: "/ui/Scene.svelte", name: "default" },
			SCENES: { file: "/ui/Scene.svelte", name: "SCENES" },
			notify: { file: "/ui/stores/toast.svelte.js", name: "toast" },
			clamp: { file: "/ui/utils.js", name: "clamp" },
			Box: { file: "/ui/utils.js", name: "Box" },
			A: { file: "/ui/utils.js", name: "A" },
			B: { file: "/ui/utils.js", name: "B" },
			VERSION: { file: "/ui/index.js", name: "VERSION" },
			hidden: { file: "/ui/index.js", name: "hidden" },
		});
	});
});

describe("fromOwnFiles (#2781)", () => {
	const names = new Map<string, Home>([
		["Button", { file: "/ui/Button.svelte", name: "default" }],
		["toast", { file: "/ui/toast.svelte.js", name: "toast" }],
	]);
	const own = (code: string) =>
		fromOwnFiles(code, parse, async (source) => (source === UI ? names : null));

	it("imports each name from its file and leaves a name it does not know on the entry", async () => {
		expect(await own(`import { Button as B, toast, Other } from "${UI}";`)).toBe(
			`import { default as B } from "/ui/Button.svelte"; import { toast as toast } from "/ui/toast.svelte.js"; import { Other as Other } from "${UI}";`
		);
	});

	it("does the same for a re-export", async () => {
		expect(await own(`export { Button, toast as t } from "${UI}";`)).toBe(
			'export { default as Button } from "/ui/Button.svelte"; export { toast as t } from "/ui/toast.svelte.js";'
		);
	});

	it("keeps the line of everything below", async () => {
		const out = await own(`import {\n\tButton,\n\ttoast,\n} from "${UI}";\nconst line = 5;`);
		expect(out?.split("\n")[4]).toBe("const line = 5;");
	});

	it("touches nothing else", async () => {
		for (const code of [
			`import * as ui from "${UI}";`,
			`export * from "${UI}";`,
			`import "${UI}/styles/global.css";`,
			`import { Other } from "${UI}";`,
			`const sample = 'import { Button } from "${UI}"';`,
			'import { Button } from "./Button.svelte";',
		])
			expect(await own(code), code).toBeNull();
	});
});
