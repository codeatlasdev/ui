/**
 * The text to show for anything thrown (#2735): the schema messages of a validation failure (`data.issues`, as RPC
 * libraries send it, or `issues`, as `ZodError` has it), else `message`, else `String(error)`. An issue list with an
 * entry that has no string message is ignored as a whole.
 *
 * ```ts
 * save().catch((e) => toast.error(errorMessage(e)));
 * ```
 */
export function errorMessage(error: unknown): string {
	const e = error as { message?: unknown; issues?: unknown; data?: { issues?: unknown } } | null;
	const issues: unknown = e?.data?.issues ?? e?.issues;
	if (Array.isArray(issues) && issues.length > 0) {
		const texts = issues.map((issue) => (issue as { message?: unknown } | null)?.message);
		if (texts.every((text) => typeof text === "string" && text !== ""))
			return [...new Set(texts)].join("; ");
	}
	return typeof e?.message === "string" && e.message ? e.message : String(error);
}
