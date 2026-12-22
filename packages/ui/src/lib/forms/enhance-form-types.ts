// The options of `enhanceForm` (enhance-form.ts).

import type { getGroup } from "../i18n/catalog.js";
import type { formsSend } from "../i18n/groups/forms-send.js";
import type { FieldMessages } from "./enhance-form-data.js";

type FormMessages = ReturnType<typeof getGroup<typeof formsSend>>;

export type EnhanceFormMessages = Partial<
	Pick<
		FormMessages,
		| "errorSummary"
		| "fieldInvalid"
		| "formSending"
		| "formSent"
		| "formFailed"
		| "formTooMany"
		| "formOffline"
	>
>;

export interface EnhanceFormError {
	/** What to show: the API's `error`, or the status message. */
	message: string;
	/** The field the API named, when it did. */
	field?: string;
	/** HTTP status, absent for a network failure. */
	status?: number;
}

export interface EnhanceFormOptions {
	/** Where to send the data. Default: the form's `action`. With neither, a valid form submits natively (only validation is enhanced). */
	endpoint?: string;
	/** Default: the form's `method`, then `POST`. */
	method?: string;
	/** Send `application/json` instead of `FormData`; a checkbox without a `value` is sent as `true` or `false`. */
	json?: boolean;
	/** Language of the messages. Default: `<html lang>`, then `en`. */
	locale?: string;
	/** Replace any of the built-in messages. */
	messages?: EnhanceFormMessages;
	/** The page's message per field, over the browser's: `{ email: { valueMissing: "…", typeMismatch: "…" } }`. */
	fieldMessages?: FieldMessages;
	/**
	 * When a field is checked first: on submit, or already when the person leaves it with a wrong value in it. An
	 * empty field waits for the submit. @default "submit"
	 */
	validateOn?: "submit" | "blur";
	/**
	 * The page's text for an answer that is not 2xx: `(body) => t[body.code]`. `body` is the parsed JSON, `null` when it
	 * is not JSON. Return nothing to keep the default (the API's `error`, or the status message).
	 */
	errorMessage?: (body: unknown, status: number) => string | undefined;
	/** A 2xx came back; the form is already reset and the status is focused. */
	onSuccess?: (response: Response, form: HTMLFormElement) => void;
	/** The request failed (a status that is not 2xx, or the network). The messages are already shown. */
	onError?: (error: EnhanceFormError, form: HTMLFormElement) => void;
	/** Default: `globalThis.fetch`. */
	fetch?: typeof fetch;
}
