import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { builtinModules } from "node:module";
import { join } from "node:path";

const PKG = join(import.meta.dir, "../..");
const pkg = JSON.parse(readFileSync(join(PKG, "package.json"), "utf8"));
const DECLARED = new Set([
	...Object.keys(pkg.dependencies),
	...Object.keys(pkg.peerDependencies),
	pkg.name,
]);
const ts = new Bun.Transpiler({ loader: "ts" });

/** What the shipped file asks the resolver for: type-only imports are erased. */
function imports(file: string): string[] {
	const src = readFileSync(join(PKG, file), "utf8");
	if (!file.endsWith(".svelte")) return ts.scanImports(src).map((i) => i.path);
	return [...src.matchAll(/^<script(?:"[^"]*"|[^>"])*>([\s\S]*?)^<\/script>/gm)].flatMap((m) =>
		ts.scanImports(m[1]).map((i) => i.path)
	);
}

// #2210: `import("vite")` in a dev-only branch was declared nowhere. An isolated install (Bun's global store, pnpm)
// links only what the package declares, so the dev server died there and nowhere else.
describe("the library imports only what it declares", () => {
	it("every bare import of src/lib is a dependency or a peer", () => {
		const undeclared = [...new Bun.Glob("src/lib/**/*.{ts,svelte}").scanSync(PKG)]
			.filter((f) => !/\.(?:test|d)\.|\/templates\//.test(f))
			.flatMap((f) =>
				imports(f)
					.filter((i) => !/^[./#$]|^(?:node|virtual|bun):/.test(i))
					.map((i) =>
						i
							.split("/")
							.slice(0, i.startsWith("@") ? 2 : 1)
							.join("/")
					)
					.filter((name) => !DECLARED.has(name) && !builtinModules.includes(name))
					.map((name) => `${f}: ${name}`)
			);
		expect(undeclared).toEqual([]);
	});
});
