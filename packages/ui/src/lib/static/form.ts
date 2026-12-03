// ─── Static form markup: server-rendered, submits with no script ──────────────────────────────────────────
//
// `staticForm` + `formField` write the HTML a form needs to work and look right before any script loads
// (`ca-sform*` classes in `styles/static.css`): labelled controls, the right mobile keyboard, an empty
// focusable status line ready to be filled (spoken through `announce()` by `enhanceForm`). `enhanceForm()` (`@codeatlasdev/ui/forms`) then adds the
// per-field messages, focus and the request on top of the same markup.

import { getGroup } from "../i18n/catalog.js";
import { staticSite } from "../i18n/groups/staticSite.js";
import { escapeHtml } from "../utils/html.js";
import { attrs, el, type Rich, rich } from "./html.js";

type FieldKind = "text" | "email" | "tel" | "number" | "url" | "date" | "textarea" | "select";

/** Mobile keyboard and autofill hints that go with a kind: the browser's keyboard is the one that fits. */
const HINTS: Partial<Record<FieldKind, Record<string, string>>> = {
	email: {
		type: "email",
		inputmode: "email",
		autocapitalize: "none",
		autocomplete: "email",
		spellcheck: "false",
	},
	tel: { type: "tel", inputmode: "tel", autocomplete: "tel" },
	url: {
		type: "url",
		inputmode: "url",
		autocapitalize: "none",
		autocomplete: "url",
		spellcheck: "false",
	},
	number: { type: "text", inputmode: "numeric" },
};

export interface FormFieldOptions {
	name: string;
	label: string;
	kind?: FieldKind;
	required?: boolean;
	/** Show "(optional)" after the label. */
	optional?: boolean;
	/** Help text under the control, read after the label. */
	description?: string;
	value?: string;
	placeholder?: string;
	/** `<option>`s of a `select`. */
	options?: { value: string; label: string }[];
	/** Any other attribute of the control: `pattern`, `minlength`, `maxlength`, `autocomplete`, `rows`. Overrides the hints of the kind. */
	attrs?: Record<string, string | number | boolean>;
	/** Language of the built-in words. Default `en`. */
	locale?: string;
	class?: string;
}

export function formField(o: FormFieldOptions): string {
	const kind = o.kind ?? "text";
	const id = `f-${o.name}`;
	const descId = o.description ? `${id}-desc` : undefined;
	const m = getGroup(staticSite, o.locale ?? "en");
	const common = {
		id,
		name: o.name,
		required: o.required,
		"aria-describedby": descId,
		enterkeyhint: kind === "textarea" ? undefined : "next",
		...(HINTS[kind] ?? (kind === "text" || kind === "date" ? { type: kind } : {})),
		...o.attrs,
	};
	const control =
		kind === "textarea"
			? `<textarea class="ca-sform__control"${attrs({ ...common, rows: 4 })}>${escapeHtml(o.value ?? "")}</textarea>`
			: kind === "select"
				? `<select class="ca-sform__control"${attrs(common)}>${(o.options ?? [])
						.map(
							(x) =>
								`<option${attrs({ value: x.value, selected: x.value === o.value })}>${escapeHtml(x.label)}</option>`
						)
						.join("")}</select>`
				: `<input class="ca-sform__control"${attrs({ ...common, value: o.value, placeholder: o.placeholder })}>`;
	return `<div class="ca-sform__field${o.class ? ` ${escapeHtml(o.class)}` : ""}"><label class="ca-sform__label" for="${id}">${escapeHtml(o.label)}${
		o.optional && !o.required
			? ` <span class="ca-sform__optional">(${escapeHtml(m.optional)})</span>`
			: ""
	}</label>${control}${descId ? `<p class="ca-sform__hint" id="${descId}">${escapeHtml(o.description as string)}</p>` : ""}</div>`;
}

/** A checkbox with its label: a 24px box in a 44px row. */
export function formCheckbox(o: {
	name: string;
	label: Rich;
	value?: string;
	required?: boolean;
}): string {
	const id = `f-${o.name}`;
	return `<div class="ca-sform__field ca-sform__field--check"><input class="ca-sform__check" type="checkbox"${attrs({ id, name: o.name, value: o.value, required: o.required })}><label for="${id}">${rich(o.label)}</label></div>`;
}

export interface StaticFormOptions {
	/** Where it posts with no script. */
	action: string;
	method?: "post" | "get";
	/** The fields, as `formField()` / `formCheckbox()` markup, plus anything else. */
	fields: string[];
	submit: string;
	/** Accessible name of the form. */
	label?: string;
	/** Hidden honeypot or token inputs, as markup. */
	hidden?: string;
	class?: string;
}

export function staticForm(o: StaticFormOptions): string {
	return `${el(
		"form",
		`ca-sform${o.class ? ` ${o.class}` : ""}`,
		{ action: o.action, method: o.method ?? "post", "aria-label": o.label },
		`${o.hidden ?? ""}${o.fields.join("")}<button class="ca-mk-btn ca-mk-btn--primary ca-sform__submit" type="submit">${escapeHtml(o.submit)}</button><p class="ca-sform__status" data-ca-form-status tabindex="-1"></p>`
	)}`;
}
