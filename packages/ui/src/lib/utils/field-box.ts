/** The value of `data-ca-field-ring`: how the shared box of a field is drawn (components/field-ring.css). */
export function fieldBox(s: {
	error?: unknown;
	disabled?: boolean;
	readonly?: boolean | null;
}): string {
	return s.disabled ? "disabled" : s.error ? "error" : s.readonly ? "readonly" : "";
}
