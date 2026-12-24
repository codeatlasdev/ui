import { readFile } from "node:fs/promises";
import { posix } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

/** The folder this package runs from (`dist/`, or `src/lib/` in its own repository), with `/` on every system. */
export const PACKAGE = fileURLToPath(new URL("../", import.meta.url)).replaceAll("\\", "/");
const NAME = "@codeatlasdev/ui";

/** Where a name is declared: the file, and what the file calls it. */
export interface Home {
	file: string;
	name: string;
}
/** The parts of an ESTree module this file reads. */
interface Specifier {
	type: string;
	local: { name: string };
	imported?: { name: string };
	exported?: { name: string };
}
interface Statement {
	type: string;
	start: number;
	end: number;
	source?: { value: string } | null;
	specifiers?: Specifier[];
	exportKind?: string;
	exported?: unknown;
	declaration?: { id?: { name: string } | null; declarations?: { id: { name?: string } }[] } | null;
}
export type Parse = (code: string, options: { lang: "js" | "ts" }) => { body: unknown[] };

/** The names each module of the package exports, followed to the file that declares them. */
export function packageHomes(parse: Parse, read = (file: string) => readFile(file, "utf8")) {
	const known = new Map<string, Promise<Map<string, Home>>>();

	function homes(file: string): Promise<Map<string, Home>> {
		const found = known.get(file) ?? follow(file);
		known.set(file, found);
		return found;
	}

	/** A relative import of the package. In its sources a `.js` import is a `.ts` file. */
	const at = (from: string, path: string) => {
		const file = posix.join(posix.dirname(from), path);
		return from.endsWith(".ts") ? file.replace(/\.js$/, ".ts") : file;
	};

	async function follow(file: string): Promise<Map<string, Home>> {
		const out = new Map<string, Home>();
		if (!/\.[jt]s$/.test(file)) return out;
		const own = (name?: string) => name && out.set(name, { file, name });
		const lang = file.endsWith(".ts") ? "ts" : "js";
		for (const node of parse(await read(file), { lang }).body as Statement[]) {
			if (node.exportKind === "type") continue;
			const path = node.source?.value;
			if (node.type === "ExportAllDeclaration") {
				if (path?.startsWith(".") && !node.exported)
					for (const [name, home] of await homes(at(file, path))) out.set(name, home);
				continue;
			}
			if (node.type !== "ExportNamedDeclaration") continue;
			own(node.declaration?.id?.name);
			for (const { id } of node.declaration?.declarations ?? []) own(id.name);
			for (const { local, exported } of node.specifiers ?? []) {
				if (!exported) continue;
				if (path === undefined) own(exported.name);
				else if (path.startsWith(".")) {
					const target = at(file, path);
					const home = (await homes(target)).get(local.name);
					out.set(exported.name, home ?? { file: target, name: local.name });
				}
			}
		}
		return out;
	}
	return homes;
}

/**
 * Rewrites the named imports and re-exports of `code` that come from an entry of the package to the files behind the
 * names. `entry` answers with the names of an entry, `null` for any other module. A name with no file of its own,
 * `import *` and `export *` stay on the entry. `null` when nothing changes.
 */
export async function fromOwnFiles(
	code: string,
	parse: Parse,
	entry: (source: string) => Promise<ReadonlyMap<string, Home> | null>
): Promise<string | null> {
	if (!code.includes(NAME) && !code.includes(PACKAGE)) return null;
	const edits: { start: number; end: number; text: string }[] = [];
	for (const node of parse(code, { lang: "js" }).body as Statement[]) {
		const source = node.source?.value;
		const word = { ImportDeclaration: "import", ExportNamedDeclaration: "export" }[node.type];
		if (!word || !source || !node.specifiers?.length) continue;
		if (node.specifiers.some((s) => !/^(Import|Export)Specifier$/.test(s.type))) continue;
		const names = await entry(source);
		if (!names) continue;
		const lines: string[] = [];
		const rest: string[] = [];
		for (const { local, imported, exported } of node.specifiers) {
			const [from, to] = imported ? [imported.name, local.name] : [local.name, exported?.name];
			const home = names.get(from);
			if (home) lines.push(`${word} { ${home.name} as ${to} } from ${JSON.stringify(home.file)};`);
			else rest.push(`${from} as ${to}`);
		}
		if (!lines.length) continue;
		if (rest.length) lines.push(`${word} { ${rest.join(", ")} } from ${JSON.stringify(source)};`);
		// One line, and the breaks of the original after it: the lines below keep their numbers in the source map.
		const breaks = code.slice(node.start, node.end).replace(/[^\n]/g, "");
		edits.push({ start: node.start, end: node.end, text: lines.join(" ") + breaks });
	}
	if (!edits.length) return null;
	return edits.reduceRight(
		(out, { start, end, text }) => out.slice(0, start) + text + out.slice(end),
		code
	);
}

/**
 * `import { Button } from "@codeatlasdev/ui"` in an app becomes an import of the file of `Button`. A page links the
 * style sheets of every module it can reach, and through the package root it reaches each one the site uses (#2781).
 */
export function ownFiles(): Plugin {
	let homes: ReturnType<typeof packageHomes> | undefined;
	return {
		name: "@codeatlasdev/ui:own-files",
		enforce: "post",
		transform: {
			filter: { id: { include: /\.(astro|mdx?|svelte|[cm]?[jt]s)$/, exclude: /\/node_modules\// } },
			async handler(code, id) {
				if (id.startsWith(PACKAGE)) return null;
				const parse: Parse = (text, options) => this.parse(text, options);
				homes ??= packageHomes(parse);
				const names = homes;
				const own = await fromOwnFiles(code, parse, async (source) => {
					if (!source.startsWith(NAME) && !source.startsWith(PACKAGE)) return null;
					const file = (await this.resolve(source, id))?.id.split("?")[0]?.replaceAll("\\", "/");
					return file?.startsWith(PACKAGE) ? names(file) : null;
				});
				return own === null ? null : { code: own, map: null };
			},
		},
	};
}
