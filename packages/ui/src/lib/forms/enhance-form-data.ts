// ─── enhanceForm over the form's controls: which to check, what to say about one, what to send ──────────

/** A validity state of a control: `valueMissing`, `typeMismatch`, `tooShort`, `patternMismatch`… */
export type ValidityKey = Exclude<keyof ValidityState, "valid">;

/**
 * The page's message for each field, by `name`: one text for any failure, or one per validity state. A state the
 * dictionary leaves out falls back to the browser's message (in the browser's language), then a generic one.
 */
export type FieldMessages = Record<string, string | Partial<Record<ValidityKey, string>>>;

export type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

export const isControl = (el: Element): el is Control =>
	el instanceof HTMLInputElement ||
	el instanceof HTMLSelectElement ||
	el instanceof HTMLTextAreaElement;

/** Controls the browser would validate, one per name (a radio group is one field). */
export function fields(form: HTMLFormElement): Control[] {
	const seen = new Set<string>();
	return [...form.elements].filter(isControl).filter((c) => {
		if (!c.willValidate || !c.name) return false;
		if (seen.has(c.name)) return false;
		seen.add(c.name);
		return true;
	});
}

const DESCRIBED = "aria-describedby";

/** The ids in `control`'s `aria-describedby`. */
export const describedBy = (control: Control): string[] =>
	(control.getAttribute(DESCRIBED) ?? "").split(" ").filter(Boolean);

/** Sets `control`'s description ids to `ids`, dropping the attribute when there is none. */
export function describe(control: Control, ids: string[]): void {
	if (ids.length) control.setAttribute(DESCRIBED, ids.join(" "));
	else control.removeAttribute(DESCRIBED);
}

/** What to show under an invalid `control`. */
export function invalidMessage(
	control: Control,
	messages: FieldMessages | undefined,
	fallback: string
): string {
	const own = messages?.[control.name];
	if (typeof own === "string") return own;
	const state = own && (Object.keys(own) as ValidityKey[]).find((k) => control.validity[k]);
	return (state && own?.[state]) || control.validationMessage || fallback;
}

/**
 * The form as a JSON object: each name once, the last value winning as in `FormData`, and a checkbox without a
 * `value` (the browser sends `"on"`, or nothing when unchecked) as `true` or `false`.
 */
export function jsonBody(form: HTMLFormElement, data: FormData): Record<string, unknown> {
	const body: Record<string, unknown> = Object.fromEntries(data);
	for (const c of form.elements)
		if (
			c instanceof HTMLInputElement &&
			c.type === "checkbox" &&
			c.name &&
			!c.hasAttribute("value")
		)
			body[c.name] = c.checked;
	return body;
}
