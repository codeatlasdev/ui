/** The token props of the layout primitives (`LayoutProps`), listed member by member instead of an opaque `extends`. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { propName } from "./ast.ts";
import { LIB } from "./paths.ts";

/** Members of `LayoutProps` (components/Layout/layout.ts), the source of every layout primitive's token props. */
let layoutMembers: Map<string, ts.TypeElement> | undefined;
function layoutPropMembers(): Map<string, ts.TypeElement> {
	if (layoutMembers) return layoutMembers;
	const file = join(LIB, "components/Layout/layout.ts");
	const sf = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.ESNext, true);
	layoutMembers = new Map();
	for (const st of sf.statements)
		if (ts.isInterfaceDeclaration(st) && st.name.text === "LayoutProps")
			for (const m of st.members)
				if (ts.isPropertySignature(m) && m.name) layoutMembers.set(propName(m.name), m);
	return layoutMembers;
}

/**
 * `Pick<LayoutProps, 'gap' | 'p'>` (what Flex, Stack, Grid, Box, Container, Section and Surface take): the
 * picked members of `LayoutProps`, so the manifest lists the token props instead of an opaque `extends`.
 * Anything else is `undefined`. Member nodes belong to layout.ts, hence they carry their own source file.
 */
export function layoutPick(
	type: ts.TypeReferenceNode | ts.ExpressionWithTypeArguments
): ts.TypeElement[] | undefined {
	const name = ts.isTypeReferenceNode(type) ? type.typeName : type.expression;
	if (name.getText() !== "Pick") return undefined;
	const [target, keys] = type.typeArguments ?? [];
	if (!target || !keys || target.getText() !== "LayoutProps") return undefined;
	const names = (ts.isUnionTypeNode(keys) ? keys.types : [keys]).map((k) =>
		ts.isLiteralTypeNode(k) && ts.isStringLiteral(k.literal) ? k.literal.text : undefined
	);
	if (names.some((n) => n === undefined)) return undefined;
	const all = layoutPropMembers();
	return names.flatMap((n) => all.get(n as string) ?? []);
}

/**
 * `PolymorphicAttributes<T, Own>` (Flex, Stack, Grid, Box): `Own` holds the token props, the rest is the tag's
 * own attributes. Returns the members of a `Pick<LayoutProps, ...>` `Own`, or `undefined` for any other shape.
 */
export function polymorphicOwn(type: ts.TypeNode): ts.TypeElement[] | undefined {
	if (!ts.isTypeReferenceNode(type) || type.typeName.getText() !== "PolymorphicAttributes")
		return undefined;
	const own = type.typeArguments?.[1];
	return own && ts.isTypeReferenceNode(own) ? layoutPick(own) : undefined;
}

/** The base name and the omitted keys of `Omit<Base, 'a' | 'b'>`, or `undefined` for any other shape. */
export function omitOf(t: ts.ExpressionWithTypeArguments) {
	if (t.expression.getText() !== "Omit") return undefined;
	const [base, keys] = t.typeArguments ?? [];
	if (!base || !keys || !ts.isTypeReferenceNode(base) || base.typeArguments) return undefined;
	const names = (ts.isUnionTypeNode(keys) ? keys.types : [keys]).map((k) =>
		ts.isLiteralTypeNode(k) && ts.isStringLiteral(k.literal) ? k.literal.text : ""
	);
	return { base: base.typeName.getText(), keys: new Set(names) };
}
