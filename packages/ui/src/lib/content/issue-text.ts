import type { GroupMessages } from "../i18n/catalog.js";
// The sentence of a validation problem, as `BlockEditor` shows it.
import type { content } from "../i18n/groups/content.js";
import type { BlockDef, BlockIssue, Field } from "./block-types.js";

type Schema = Readonly<Record<string, BlockDef>>;

/** The field a path points at (`items.1.question` → the `question` field of the list's item). */
function fieldAt(
	schema: Schema,
	type: string,
	path: string
): { name: string; field: Field } | undefined {
	let fields: Readonly<Record<string, Field>> | undefined = Object.hasOwn(schema, type)
		? schema[type]?.fields
		: undefined;
	let found: { name: string; field: Field } | undefined;
	for (const seg of path.split(".")) {
		if (/^\d+$/.test(seg)) continue;
		const f: Field | undefined = fields?.[seg];
		if (!f) return found;
		found = { name: seg, field: f };
		fields = f.kind === "list" ? f.item : f.kind === "object" ? f.fields : undefined;
	}
	return found;
}

export function describeIssue(
	i: BlockIssue,
	schema: Schema,
	messages: GroupMessages<typeof content>,
	fieldName: (name: string, field: Field) => string
): string {
	if (i.code === "unknown-type") return messages.issueUnknown(i.type);
	const at = fieldAt(schema, i.type, i.path);
	const name = at ? fieldName(at.name, at.field) : i.path;
	switch (i.code) {
		case "required":
			return messages.issueRequired(name);
		case "too-long":
			return messages.issueTooLong(name, i.max ?? 0);
		case "too-few":
			return messages.issueTooFew(name, i.min ?? 1);
		case "too-many":
			return messages.issueTooMany(name, i.max ?? 0);
		case "invalid-url":
			return messages.issueUrl(name);
		case "invalid-color":
			return messages.issueColor(name);
		default:
			return messages.issueOption(name);
	}
}
