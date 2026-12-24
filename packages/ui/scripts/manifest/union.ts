import ts from "typescript";
import { jsDoc, oneLine, propName } from "./ast.ts";

/** What a merged prop of a union shows instead of its first declaration. */
export interface MergedProp {
	type: string;
	optional: boolean;
	description?: string;
}

/**
 * Members of a component's props and the native attribute type they extend. `merged` overrides the type, the
 * optionality and the docs of a prop that the shapes of a union declare differently.
 */
export interface PropsMembers {
	members: readonly ts.TypeElement[];
	ext: string | undefined;
	merged?: ReadonlyMap<string, MergedProp>;
}

const nameOf = (m: ts.TypeElement) => (ts.isPropertySignature(m) && m.name ? propName(m.name) : "");
const optional = (m: ts.TypeElement) => ts.isPropertySignature(m) && !!m.questionToken;
const typeText = (m: ts.TypeElement) =>
	ts.isPropertySignature(m) && m.type ? oneLine(m.type.getText(m.getSourceFile())) : "unknown";
/** `x?: never` or `x?: undefined`: this shape forbids the prop. */
function forbids(m: ts.TypeElement) {
	const k = ts.isPropertySignature(m) ? m.type?.kind : undefined;
	return k === ts.SyntaxKind.NeverKeyword || k === ts.SyntaxKind.UndefinedKeyword;
}

/** A shape's own declaration of each prop: in `Own & { href?: undefined }` the later member narrows the earlier. */
function effective(branch: PropsMembers) {
	const out = new Map<string, ts.TypeElement>();
	for (const m of branch.members) if (nameOf(m)) out.set(nameOf(m), m);
	return out;
}

/**
 * The condition of each shape, from the first prop a shape requires: "with `href`" / "without `href`" (Button),
 * "`type='single'`" / "`type='multiple'`" (ToggleGroup). Undefined when no shape requires a prop.
 */
function conditions(shapes: readonly Map<string, ts.TypeElement>[]): string[] | undefined {
	for (const shape of shapes)
		for (const [n, m] of shape) {
			if (optional(m) || forbids(m)) continue;
			return shapes.map((o) => {
				const d = o.get(n);
				if (!d || forbids(d)) return `without \`${n}\``;
				const t = ts.isPropertySignature(d) ? d.type : undefined;
				return t && ts.isLiteralTypeNode(t)
					? `\`${n}=${t.getText(d.getSourceFile())}\``
					: `with \`${n}\``;
			});
		}
	return undefined;
}

/**
 * `type Props = A | B` (a component whose element or value changes with a prop, #1892): one entry per prop, from
 * the shapes that accept it. A shape that forbids it (`form?: never` on a link) never documents it; a prop two
 * shapes declare differently (Button's `type`: a MIME hint on a link, the button type without `href`) joins their
 * types and keeps each doc under its shape's condition. Every shape's attribute set is reported in `extends`.
 */
export function mergeUnion(branches: readonly PropsMembers[]): PropsMembers {
	const shapes = branches.map(effective);
	const decls = new Map<string, { m: ts.TypeElement; b: number }[]>();
	for (const [b, shape] of shapes.entries())
		for (const [n, m] of shape) decls.set(n, [...(decls.get(n) ?? []), { m, b }]);
	const labels = conditions(shapes);
	const members: ts.TypeElement[] = [];
	const merged = new Map<string, MergedProp>();
	for (const [n, all] of decls) {
		const real = all.filter((d) => !forbids(d.m));
		const pick = (real[0] ?? all[0]).m;
		members.push(pick);
		const types = [...new Set(real.map((d) => typeText(d.m)))];
		const docs = real.flatMap((d) => {
			const doc = jsDoc(d.m);
			return doc ? [{ b: d.b, doc }] : [];
		});
		const distinct = new Set(docs.map((d) => d.doc)).size;
		const opt = all.length < branches.length || all.some((d) => optional(d.m) || forbids(d.m));
		// A shape that narrows a shared prop (`href: string` over `Own`'s documented `href?`) keeps the shared doc.
		const shared = branches
			.flatMap((b) => b.members.filter((m) => nameOf(m) === n))
			.map((m) => jsDoc(m));
		const fallback = shared.find(Boolean);
		if (types.length < 2 && distinct < 2 && opt === optional(pick) && (jsDoc(pick) || !fallback))
			continue;
		const description =
			distinct > 1 && labels
				? docs
						.map((d) => `${labels[d.b].replace(/^\w/, (c) => c.toUpperCase())}: ${d.doc}`)
						.join(" ")
				: (docs[0]?.doc ?? fallback);
		merged.set(n, { type: types.join(" | ") || typeText(pick), optional: opt, description });
	}
	const ext = [...new Set(branches.map((b) => b.ext).filter(Boolean))].join(" | ");
	return { members, ext: ext || undefined, merged };
}

/** The union of `Common & (A | B)` without what `common` declares: Button's `href` is documented there, a shape only narrows it. */
export function besideCommon(common: readonly ts.TypeElement[], union: PropsMembers): PropsMembers {
	const names = new Set(common.map(nameOf));
	return {
		...union,
		members: union.members.filter((m) => !names.has(nameOf(m))),
		merged: new Map([...(union.merged ?? [])].filter(([name]) => !names.has(name))),
	};
}
