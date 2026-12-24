// The `{{` suggestions of a text field.
import type { ComposerTrigger } from "../components/Chat/composer.js";
import { matchVariables, type Variable } from "./rich.js";

export const variableTrigger = (
	variables: readonly Variable[],
	label?: string
): ComposerTrigger => ({
	char: "{{",
	label,
	items: (q) =>
		matchVariables(variables, q).map((v) => ({ id: v.key, label: v.label, hint: `{{${v.key}}}` })),
	insert: (v) => `{{${v.id}}}`,
});
