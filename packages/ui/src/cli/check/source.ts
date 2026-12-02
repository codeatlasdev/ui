/**
 * The static check (#1583, ADR 0004 §3): what a `.svelte` file gets wrong about the library, found without
 * a browser. Five checks of its own, all against the generated manifest:
 *
 *   unknown-component  an imported name the entry point does not export
 *   unknown-prop       an attribute that is no prop, snippet, forwarded attribute, `data-*`, `aria-*` or handler
 *   internal-import    an import that reaches into the package's files
 *   optional-peer      an entry point imported while the peer it needs is not installed
 *   part-override      app CSS on a `.ca-*` class that is not a stable part
 *
 * plus every `ui-guard` rule (`hex`, `px`, `inline-style`, `global-ca`, `i18n-literal`, ...), run by the
 * guard itself and reported under the registry id of its rule. Every finding carries `source` and a `fix`
 * that names the real API.
 */
import type { AST } from "svelte/compiler";
import { missingPeerMessage, type PeerProblem, peerOf } from "../../lib/optional-peers.ts";
import { findingFrom, getRule, rules as registry } from "../../lib/rules/index.ts";
import { svelteParser } from "../svelte-parse.ts";
import { type GuardOptions, guardSource } from "../ui-guard.ts";
import { unstableSelectors } from "../workarounds.ts";
import { isAttributeOf } from "./attributes.ts";
import { type Catalog, componentAt, isEntryPoint, PACKAGE } from "./catalog.ts";
import { nearest } from "./nearest.ts";
import type { CheckFinding } from "./types.ts";

/** A Svelte AST node, read loosely: only the fields the check needs are typed. */
interface Node {
	type: string;
	start: number;
	end: number;
	name?: string;
	attributes?: Node[];
	fragment?: { nodes: Node[] };
	[key: string]: unknown;
}

interface Specifier {
	type: string;
	imported?: { name?: string; value?: string };
	local: { name: string };
	start: number;
}

interface ImportNode {
	type: string;
	source: { value: string; start: number };
	specifiers: Specifier[];
	importKind?: string;
	start: number;
}

const REACT_NAMES: Record<string, string> = { className: "class", htmlFor: "for" };

/** The registry rule behind a guard rule (`guard/hex` is `literal-color`). */
const GUARD_RULE = new Map(
	registry.flatMap((r) => (r.lint?.startsWith("guard/") ? [[r.lint, r] as const] : []))
);

/** An import path that reaches into the package's files from a relative `node_modules` path. */
const DEEP_PATH = /node_modules\/@codeatlasdev\/ui\//;

export interface CheckOptions extends GuardOptions {
	/** What an optional peer lacks in the project (`peerChecker`); without it `optional-peer` does not run. */
	peerProblem?: (peer: string) => PeerProblem | undefined;
	/** Skip the `ui-guard` rules: only the checks that need the manifest. */
	guard?: boolean;
}

/** Thrown for a file the Svelte parser rejects: it cannot be checked, and the compiler says why. */
export class ParseError extends Error {
	constructor(
		readonly file: string,
		message: string,
		readonly line: number,
		readonly column: number
	) {
		super(`${file}:${line}:${column} ${message}`);
	}
}

/** The checks of `file` (`src` is its text). Throws `ParseError` for a `.svelte` file that does not parse. */
export function checkSource(
	file: string,
	src: string,
	catalog: Catalog,
	{ guard = true, peerProblem, ...guardOptions }: CheckOptions = {}
): CheckFinding[] {
	const out: CheckFinding[] = [];
	const starts = lineStarts(src);
	const where = (offset: number) => {
		let lo = 0;
		let hi = starts.length - 1;
		while (lo < hi) {
			const mid = (lo + hi + 1) >> 1;
			if (starts[mid] <= offset) lo = mid;
			else hi = mid - 1;
		}
		return { file, line: lo + 1, column: offset - starts[lo] + 1 };
	};
	const report: Report = (rule, offset, measured, fix) => {
		const r = getRule(rule);
		if (r) out.push({ ...findingFrom(r, measured, { fix }), source: where(offset) });
	};

	if (file.endsWith(".svelte")) checkMarkup(file, src, catalog, report, peerProblem);
	for (const s of unstableSelectors(src, file, catalog.stableParts)) {
		const offset = starts[s.line - 1] + s.column - 1;
		report(
			"part-override",
			offset,
			`\`.${s.name}\` is not a stable part`,
			partFix(s.name, catalog)
		);
	}
	if (guard) out.push(...guardFindings(file, src, guardOptions, out));
	return out.sort((a, b) => a.source.line - b.source.line || a.source.column - b.source.column);
}

type Report = (rule: string, offset: number, measured: string, fix: string) => void;

function lineStarts(src: string): number[] {
	const starts = [0];
	for (let i = src.indexOf("\n"); i >= 0; i = src.indexOf("\n", i + 1)) starts.push(i + 1);
	return starts;
}

function checkMarkup(
	file: string,
	src: string,
	catalog: Catalog,
	report: Report,
	peerProblem?: (peer: string) => PeerProblem | undefined
) {
	let root: AST.Root;
	try {
		root = svelteParser.parse(src);
	} catch (e) {
		const err = e as { message: string; start?: { line: number; column: number } };
		throw new ParseError(file, err.message, err.start?.line ?? 1, (err.start?.column ?? 0) + 1);
	}
	const named = new Map<string, { spec: string; imported: string }>();
	const spaces = new Map<string, string>();
	for (const script of [root.module, root.instance])
		for (const node of (script?.content.body ?? []) as unknown as ImportNode[]) {
			if (node.type !== "ImportDeclaration") continue;
			checkImport(node, catalog, report, named, spaces, peerProblem);
		}
	if (named.size || spaces.size)
		walk(root.fragment as unknown as Node, (n) => checkUse(n, catalog, report, named, spaces));
}

/** The text of an export name: an identifier or a string literal (`import { "a-b" as c }`). */
const importedName = (s: Specifier) => s.imported?.name ?? s.imported?.value;

function checkImport(
	node: ImportNode,
	catalog: Catalog,
	report: Report,
	named: Map<string, { spec: string; imported: string }>,
	spaces: Map<string, string>,
	peerProblem?: (peer: string) => PeerProblem | undefined
) {
	const spec = node.source.value;
	const at = node.source.start;
	const inPackage = spec === PACKAGE || spec.startsWith(`${PACKAGE}/`);
	if (!inPackage && !DEEP_PATH.test(spec)) return;
	if (!inPackage || !isEntryPoint(catalog, spec)) {
		const names = node.specifiers.map((s) => importedName(s) ?? s.local.name);
		report(
			"internal-import",
			at,
			`\`${spec}\` is a file of the package, not an entry point`,
			internalFix(spec, names, catalog)
		);
		return;
	}
	const need = peerOf(spec);
	// A type-only import is erased: the peer is needed to build the app only when a value comes from the entry.
	const lacks = need && node.importKind !== "type" ? peerProblem?.(need.peer) : undefined;
	if (need && lacks) report("optional-peer", at, missingPeerMessage(need, lacks.listed), lacks.fix);
	const exported = catalog.exportsAt.get(spec);
	if (!exported) return; // a CSS or JSON entry, or one the manifest does not list: nothing to compare
	for (const s of node.specifiers) {
		if (s.type === "ImportNamespaceSpecifier") spaces.set(s.local.name, spec);
		else if (s.type === "ImportDefaultSpecifier")
			report(
				"unknown-component",
				s.start,
				`\`${spec}\` has no default export`,
				`Use a named import: \`import { ${s.local.name} } from "${spec}"\` \`get_export\` finds the entry point of a name.`
			);
		else {
			const name = importedName(s);
			if (!name) continue;
			named.set(s.local.name, { spec, imported: name });
			if (!exported.has(name))
				report(
					"unknown-component",
					s.start,
					`\`${name}\` is not exported by \`${spec}\``,
					unknownNameFix(name, spec, exported, catalog)
				);
		}
	}
}

function unknownNameFix(name: string, spec: string, exported: Set<string>, catalog: Catalog) {
	const elsewhere = catalog.homes.get(name);
	if (elsewhere)
		return `\`${name}\` is exported by ${elsewhere.map((h) => `\`${h}\``).join(", ")}: import it from there.`;
	const near = nearest(name, exported);
	return near.length
		? `Did you mean ${near.map((n) => `\`${n}\``).join(" or ")}? \`get_export\` lists every name.`
		: `\`${spec}\` has no such name: find the real one with \`list_components\` or \`get_export\`.`;
}

function internalFix(spec: string, names: string[], catalog: Catalog) {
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

/** Calls `visit` on every node of the template with a `type`, depth first. */
function walk(node: Node, visit: (n: Node) => void) {
	visit(node);
	for (const [k, v] of Object.entries(node)) {
		if (k === "type" || k === "metadata" || k === "parent") continue;
		if (Array.isArray(v)) {
			for (const c of v) if (c && typeof c === "object" && "type" in c) walk(c as Node, visit);
		} else if (v && typeof v === "object" && "type" in v) walk(v as Node, visit);
		else if (v && typeof v === "object" && "nodes" in v) walk(v as unknown as Node, visit);
	}
}

function checkUse(
	node: Node,
	catalog: Catalog,
	report: Report,
	named: Map<string, { spec: string; imported: string }>,
	spaces: Map<string, string>
) {
	if (node.type !== "Component" || !node.name) return;
	const [head, member] = node.name.split(".");
	const target = member
		? spaces.has(head)
			? { spec: spaces.get(head) as string, imported: member }
			: undefined
		: named.get(head);
	const component = target && componentAt(catalog, target.spec, target.imported);
	if (!component) return;

	const props = new Set([...component.props, ...component.snippets].map((p) => p.name));
	props.add("children");
	const forwarded = component.rest ?? [];
	const accepts = (name: string) =>
		props.has(name) ||
		forwarded.some((tag) => isAttributeOf(tag, name)) ||
		/^(?:aria-|data-)/.test(name) ||
		/^on[a-z]+$/.test(name);
	const flag = (name: string, offset: number) => {
		if (accepts(name)) return;
		const near = nearest(REACT_NAMES[name] ?? name, props);
		const hint = REACT_NAMES[name] && props.has(REACT_NAMES[name]) ? [REACT_NAMES[name]] : near;
		const list = [...props].filter((p) => p !== "children").slice(0, 12);
		const fix = hint.length
			? `Use ${hint.map((n) => `\`${n}\``).join(" or ")}.`
			: `\`${component.name}\` takes ${list.map((n) => `\`${n}\``).join(", ")}${props.size > 13 ? ", ..." : ""} ; \`get_component\` lists them with their types${forwarded.length ? "" : ". It forwards no other attributes"}.`;
		report("unknown-prop", offset, `\`${component.name}\` has no prop \`${name}\``, fix);
	};

	for (const a of node.attributes ?? []) {
		if (a.type === "Attribute" && a.name) flag(a.name, a.start);
		else if (a.type === "BindDirective" && a.name && a.name !== "this") flag(a.name, a.start);
	}
	for (const child of node.fragment?.nodes ?? [])
		if (child.type === "SnippetBlock") {
			const name = (child.expression as { name?: string } | undefined)?.name;
			if (name) flag(name, child.start);
		}
}

/** Where the manifest says to look when a selector names a part that is not stable. */
function partFix(name: string, catalog: Catalog) {
	const near = nearest(name, catalog.stableParts);
	if (near.length)
		return `Did you mean ${near.map((n) => `\`.${n}\``).join(" or ")}? \`list_parts\` lists the stable parts.`;
	const owner = [...catalog.stableParts]
		.filter((p) => name.startsWith(p) && /^(?:--|__|$)/.test(name.slice(p.length)))
		.sort((a, b) => b.length - a.length)[0];
	const component = owner && catalog.partOwner.get(owner);
	return component
		? `\`${component}\` documents its stable parts, variables and data attributes: read \`list_parts ${component}\` and use one, or set one of its \`--ca-*\` variables.`
		: "Select a stable part from `list_parts`, set a component `--ca-*` variable or use a `data-*` hook.";
}

/** The `ui-guard` findings of the file as registry findings; a `global-ca` on the line of a part override is dropped (same selector). */
function guardFindings(
	file: string,
	src: string,
	options: GuardOptions,
	own: CheckFinding[]
): CheckFinding[] {
	const overridden = new Set(
		own.filter((f) => f.rule === "part-override").map((f) => f.source.line)
	);
	const out: CheckFinding[] = [];
	for (const v of guardSource(file, src, options)) {
		if (v.allowed) continue;
		if (v.rule === "global-ca" && overridden.has(v.line)) continue;
		const rule = GUARD_RULE.get(`guard/${v.rule}`);
		if (!rule) continue;
		const line = src.split("\n")[v.line - 1] ?? "";
		const column = v.column ?? line.length - line.trimStart().length + 1;
		out.push({ ...findingFrom(rule, v.message), source: { file, line: v.line, column } });
	}
	return out;
}
