// What to write instead of an import the package does not have: the entry point that exports the name, or the nearest name.
import { aliasFix, aliasOf } from "../aliases.ts";
import type { Catalog } from "./catalog.ts";
import { nearest } from "./nearest.ts";

export function unknownNameFix(
	name: string,
	spec: string,
	exported: Set<string>,
	catalog: Catalog
) {
	const alias = aliasOf(name);
	const home = alias && (exported.has(alias[0]) ? spec : catalog.homes.get(alias[0])?.[0]);
	if (alias && home) return `${aliasFix(alias)} \`import { ${alias[0]} } from "${home}"\`.`;
	const elsewhere = catalog.homes.get(name);
	if (elsewhere)
		return `\`${name}\` is exported by ${elsewhere.map((h) => `\`${h}\``).join(", ")}: import it from there.`;
	const near = nearest(name, exported);
	return near.length
		? `Did you mean ${near.map((n) => `\`${n}\``).join(" or ")}? \`get_export\` lists every name.`
		: `\`${spec}\` has no such name: find the real one with \`list_components\` or \`get_export\`.`;
}

export function internalFix(spec: string, names: string[], catalog: Catalog) {
	const guess = spec
		.split("/")
		.pop()
		?.replace(/\.[a-z]+$/, "");
	const wanted = [...new Set([...names, ...(guess ? [guess] : [])])];
	const found = wanted.flatMap((n) => {
		const home = catalog.homes.get(n)?.[0];
		return home ? [{ name: n, home }] : [];
	});
	if (!found.length)
		return "Import from `@codeatlasdev/ui` or one of its entry points; `get_export` finds the entry point of a name.";
	return `Import from the entry point: ${found.map((f) => `\`import { ${f.name} } from "${f.home}"\``).join("; ")}.`;
}
