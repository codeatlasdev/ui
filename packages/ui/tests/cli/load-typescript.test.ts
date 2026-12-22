import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { migrateReact } from "../../src/cli/migrate-react.ts";
import { loadTypescript } from "../../src/cli/typescript.ts";

// #2204: TypeScript 7 exports no JS API. `migrate` skipped every file with it and said "Nothing to rewrite".
const app = mkdtempSync(join(tmpdir(), "ca-ts7-"));
afterAll(() => rmSync(app, { recursive: true, force: true }));
const lib = join(app, "node_modules/typescript");
mkdirSync(lib, { recursive: true });
writeFileSync(
	join(lib, "package.json"),
	'{"name":"typescript","version":"7.1.2","main":"index.js"}'
);
writeFileSync(join(lib, "index.js"), 'module.exports = { version: "7.1.2" };');

describe("a project on TypeScript 7", () => {
	it("is parsed with the typescript next to the CLI", () => {
		expect(loadTypescript(app)?.createSourceFile).toBeFunction();
	});

	it("migrate-react lists its imports", () => {
		const file = join(app, "Old.tsx");
		writeFileSync(file, 'import { Button } from "@/components/ui/button";\n');
		const lines: string[] = [];
		expect(migrateReact([file], { cwd: app, log: (l) => lines.push(l) })).toBe(true);
		expect(lines.join()).toContain("Old.tsx:1 Button -> Button");
	});
});
