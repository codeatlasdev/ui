import type { Snippet } from "svelte";

/** Address shape returned by a CEP lookup (ViaCEP field names). */
export interface CepAddress {
	logradouro: string;
	bairro: string;
	localidade: string;
	uf: string;
}

/** What MaskedField, CepField, PhoneField and MoneyInput hand to the `TextField` underneath, as they got it. */
// single quotes keep the manifest's `size` text as it was (formatter off for the next statement)
// oxfmt-ignore
export interface FormFieldProps {
	label?: string;
	/** Keeps the label for assistive technology only (passed to `TextField`). */
	hideLabel?: boolean;
	placeholder?: string;
	error?: string;
	description?: string;
	disabled?: boolean;
	required?: boolean;
	readonly?: boolean;
	size?: 'sm' | 'md' | 'lg';
	class?: string;
	name?: string;
	/** The input's `id` (passed to `TextField`): the label, hint and error ids follow it. Generated when absent. */
	id?: string;
	/** Focuses the input when it mounts; a `Dialog` keeps that focus on open instead of focusing its panel (passed to `TextField`). */
	autofocus?: boolean;
	/** Ids of other elements that describe the input, kept ahead of its hint or error ids (passed to `TextField`). */
	"aria-describedby"?: string;
	onfocus?: (e: FocusEvent) => void;
	onblur?: (e: FocusEvent) => void;
}

/** A `FormFieldProps` field with content before and after the input. */
export interface FormFieldAdornProps extends FormFieldProps {
	/** Inside the field, before the value. */
	leading?: Snippet;
	/** Inside the field, after the value. */
	trailing?: Snippet;
}
