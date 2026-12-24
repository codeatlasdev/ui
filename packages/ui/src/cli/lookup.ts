// What `get_component`, `get_export` and `codeatlas-ui component` answer: one lookup, so they say the same (#2421).
import { aliasFix, aliasOf } from "./aliases.ts";
import { allowedValues, typeAliases } from "./check/values.ts";
import { didYouMean, squash } from "./names.ts";

interface Entry {
	name: string;
	import: string;
	signature?: string;
}

interface Component extends Entry {
	props: readonly { name: string; type?: string }[];
}

export interface Lookup {
	components: readonly Component[];
	exports: readonly Entry[];
}

export interface Answer {
	ok: boolean;
	text: string;
}

/** What a component's own page sends a reader elsewhere for. */
const NOTES: Readonly<Record<string, string>> = {
	Callout: "For success, warning and info use `Alert` with `severity`.",
};

/** The entry, each prop typed by a named union listing its values (`ButtonVariant`, #2426). */
function expanded(component: Component, aliases: ReadonlyMap<string, string>) {
	const props = component.props.map((p) => {
		if (!p.type || !/\b[A-Z]\w*\b/.test(p.type)) return p;
		const values = allowedValues(p.type, aliases);
		return values ? { ...p, values } : p;
	});
	const note = NOTES[component.name];
	return { ...component, ...(note ? { note } : {}), props };
}

const json = (hits: unknown[]) => JSON.stringify(hits.length === 1 ? hits[0] : hits, null, 2);

const named = <T extends Entry>(list: readonly T[], name: string) =>
	list.filter((e) => squash(e.name) === squash(name));

/** A name from another kit: what to use instead. */
const elsewhere = (name: string) => {
	const alias = aliasOf(name);
	return alias ? ` ${aliasFix(alias)}` : undefined;
};

export function lookupComponent(source: Lookup, name: string): Answer {
	const hits = named(source.components, name);
	if (hits.length) {
		const aliases = typeAliases(source.exports);
		return { ok: true, text: json(hits.map((c) => expanded(c, aliases))) };
	}
	const other = named(source.exports, name).length > 0;
	const names = source.components.map((c) => c.name);
	const hint = other
		? " It is not a component: use get_export."
		: (elsewhere(name) ?? didYouMean(name, names));
	return { ok: false, text: `No component "${name}".${hint}` };
}

export function lookupExport(source: Lookup, name: string): Answer {
	const hits = named(source.exports, name);
	if (hits.length) return { ok: true, text: json(hits) };
	if (named(source.components, name).length)
		return { ok: false, text: `No export "${name}". It is a component: use get_component.` };
	const names = source.exports.map((e) => e.name);
	const withImport = (real: string) =>
		`${real} (${source.exports.find((e) => e.name === real)?.import})`;
	const hint = elsewhere(name) ?? didYouMean(name, names, withImport);
	return { ok: false, text: `No export "${name}".${hint} For components use get_component.` };
}
