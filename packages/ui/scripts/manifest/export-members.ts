/** What an exported interface, object type or class has inside: each member with its type and note. */
import ts from "typescript";
import { docProse, oneLine, propName } from "./ast.ts";

export interface ManifestExportMember {
	name: string;
	type: string;
	optional: boolean;
	description?: string;
}

export const TYPE_FLAGS =
	ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope;

const HIDDEN = ts.ModifierFlags.Private | ts.ModifierFlags.Protected | ts.ModifierFlags.Static;

/** What a caller of an instance sees: no constructor, setter, `#private` or static member. */
const isPublicMember = (m: ts.ClassElement): boolean =>
	!!m.name &&
	!ts.isPrivateIdentifier(m.name) &&
	!ts.isSetAccessor(m) &&
	(ts.getCombinedModifierFlags(m) & HIDDEN) === 0;

/** Fields of an interface or object type alias, or the public members of a class, with the JSDoc of each. */
export function exportMembers(
	decl: ts.Declaration,
	sf: ts.SourceFile,
	checker: ts.TypeChecker
): ManifestExportMember[] | undefined {
	let elements: readonly (ts.TypeElement | ts.ClassElement)[] | undefined;
	if (ts.isInterfaceDeclaration(decl)) elements = decl.members;
	else if (ts.isTypeAliasDeclaration(decl) && ts.isTypeLiteralNode(decl.type))
		elements = decl.type.members;
	else if (ts.isClassDeclaration(decl)) elements = decl.members.filter(isPublicMember);
	if (!elements?.length) return undefined;
	const out: ManifestExportMember[] = [];
	for (const m of elements) {
		const isMethod = ts.isMethodSignature(m) || ts.isMethodDeclaration(m);
		const isField = ts.isPropertySignature(m) || ts.isPropertyDeclaration(m) || ts.isGetAccessor(m);
		if (!isMethod && !isField) continue;
		const doc = ts.getJSDocCommentsAndTags(m).find(ts.isJSDoc);
		const description = doc
			? docProse(
					doc
						.getText(sf)
						.replace(/^\/\*\*|\*\/$/g, "")
						.replace(/^\s*\* ?/gm, "")
				)
			: undefined;
		const inferred = () =>
			ts.isClassDeclaration(decl)
				? checker.typeToString(checker.getTypeAtLocation(m), m, TYPE_FLAGS)
				: undefined;
		const type = isMethod
			? m.type || !inferred()
				? `(${m.parameters.map((p) => p.getText(sf)).join(", ")}) => ${oneLine(m.type?.getText(sf) ?? "void")}`
				: oneLine(inferred() ?? "")
			: oneLine(m.type?.getText(sf) ?? inferred() ?? "unknown");
		out.push({
			name: propName(m.name),
			type,
			optional: "questionToken" in m && !!m.questionToken,
			...(description ? { description } : {}),
		});
	}
	return out.length ? out : undefined;
}
