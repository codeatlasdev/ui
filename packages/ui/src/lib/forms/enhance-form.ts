// ─── enhanceForm: a plain <form> made accessible and AJAX-friendly, with no framework ─────────────────
//
// The form is server-rendered markup that submits on its own. This adds what a page can do better with
// script: one message per invalid field (`aria-invalid`, `aria-describedby`), focus on the first
// invalid control, a summary spoken through the shared `announce()` and shown as plain text, a request that keeps the page, and focus on the result.
// Plain TypeScript, no Svelte: a page script imports it from `@codeatlasdev/ui/static` (the same function is exported by `@codeatlasdev/ui/forms`).

import { getGroup } from "../i18n/catalog.js";
import { forms } from "../i18n/groups/forms.js";
import { announce } from "../utils/announce.js";

type FormMessages = ReturnType<typeof getGroup<typeof forms>>;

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
	/** Send `application/json` instead of `FormData`. */
	json?: boolean;
	/** Language of the messages. Default: `<html lang>`, then `en`. */
	locale?: string;
	/** Replace any of the built-in messages. */
	messages?: EnhanceFormMessages;
	/** A 2xx came back; the form is already reset and the status is focused. */
	onSuccess?: (response: Response, form: HTMLFormElement) => void;
	/** The request failed (a status that is not 2xx, or the network). The messages are already shown. */
	onError?: (error: EnhanceFormError, form: HTMLFormElement) => void;
	/** Default: `globalThis.fetch`. */
	fetch?: typeof fetch;
}

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

let seq = 0;

const isControl = (el: Element): el is Control =>
	el instanceof HTMLInputElement ||
	el instanceof HTMLSelectElement ||
	el instanceof HTMLTextAreaElement;

/** Controls the browser would validate, one per name (a radio group is one field). */
function fields(form: HTMLFormElement): Control[] {
	const seen = new Set<string>();
	return [...form.elements].filter(isControl).filter((c) => {
		if (!c.willValidate || !c.name) return false;
		if (seen.has(c.name)) return false;
		seen.add(c.name);
		return true;
	});
}

/**
 * Makes `form` validate, send and report itself. Returns the function that takes it all away.
 *
 *   const off = enhanceForm(document.querySelector("form"), { endpoint: "/api/lead" });
 *
 * Markup it uses when present, and creates when not: `[data-ca-form-status]` (plain text, focusable: not a live region, `announce()` speaks)
 * and, next to each control, `[data-ca-error-for="<name>"]`.
 */
export function enhanceForm(form: HTMLFormElement, opts: EnhanceFormOptions = {}): () => void {
	const locale = opts.locale ?? (document.documentElement.lang || "en");
	const t = { ...getGroup(forms, locale), ...opts.messages };
	const wasNoValidate = form.noValidate;
	const own = new Map<string, { control: Control; error: HTMLElement }>();
	const ctl = new AbortController();
	let busy = false;

	// The form's own checks, one message each, below: the browser's bubbles would show one field at a time.
	form.noValidate = true;

	const statusEl = (): HTMLElement => {
		let el = form.querySelector<HTMLElement>("[data-ca-form-status]");
		if (!el) {
			el = document.createElement("p");
			el.className = "ca-sform__status";
			el.setAttribute("data-ca-form-status", "");
			form.append(el);
		}
		el.setAttribute("tabindex", "-1");
		return el;
	};

	function say(text: string, state: "sending" | "success" | "error", focus = false) {
		const el = statusEl();
		el.textContent = text;
		el.setAttribute("data-state", state);
		announce(text, state === "error" ? "assertive" : "polite");
		if (focus) el.focus();
	}

	function showError(control: Control, message: string) {
		const key = control.name;
		let entry = own.get(key);
		if (!entry) {
			const error = document.createElement("p");
			error.className = "ca-sform__error";
			error.id = `ca-form-err-${++seq}`;
			error.setAttribute("data-ca-error-for", key);
			(control.closest(".ca-sform__field") ?? control.parentElement ?? form).append(error);
			const tokens = (control.getAttribute("aria-describedby") ?? "").split(" ").filter(Boolean);
			control.setAttribute("aria-describedby", [...tokens, error.id].join(" "));
			entry = { control, error };
			own.set(key, entry);
		}
		entry.error.textContent = message;
		control.setAttribute("aria-invalid", "true");
	}

	function clearError(key: string) {
		const entry = own.get(key);
		if (!entry) return;
		const { control, error } = entry;
		control.removeAttribute("aria-invalid");
		const rest = (control.getAttribute("aria-describedby") ?? "")
			.split(" ")
			.filter((id) => id && id !== error.id);
		if (rest.length) control.setAttribute("aria-describedby", rest.join(" "));
		else control.removeAttribute("aria-describedby");
		error.remove();
		own.delete(key);
	}

	function validate(): boolean {
		const bad = fields(form).filter((c) => !c.validity.valid);
		for (const c of fields(form)) if (c.validity.valid) clearError(c.name);
		for (const c of bad) showError(c, c.validationMessage || t.fieldInvalid);
		if (!bad.length) return true;
		say(t.errorSummary(bad.length), "error");
		bad[0]?.focus();
		return false;
	}

	function onInput(e: Event) {
		const c = e.target;
		if (!(c instanceof Element) || !isControl(c) || !own.has(c.name)) return;
		if (c.validity.valid) clearError(c.name);
		else showError(c, c.validationMessage || t.fieldInvalid);
	}

	function failure(error: EnhanceFormError) {
		const control = error.field ? form.elements.namedItem(error.field) : null;
		if (control && isControl(control as Element)) {
			showError(control as Control, error.message);
			say(error.message, "error");
			(control as Control).focus();
		} else say(error.message, "error", true);
		opts.onError?.(error, form);
	}

	async function send(endpoint: string) {
		busy = true;
		form.setAttribute("aria-busy", "true");
		say(t.formSending, "sending");
		const data = new FormData(form);
		const method = (opts.method ?? form.getAttribute("method") ?? "POST").toUpperCase();
		const init: RequestInit = { method, signal: ctl.signal };
		if (opts.json) {
			init.body = JSON.stringify(Object.fromEntries(data));
			init.headers = { "content-type": "application/json" };
		} else init.body = data;
		try {
			const res = await (opts.fetch ?? fetch)(endpoint, init);
			if (res.ok) {
				form.reset();
				for (const key of [...own.keys()]) clearError(key);
				say(t.formSent, "success", true);
				opts.onSuccess?.(res, form);
			} else {
				const body = (await res.json().catch(() => null)) as {
					error?: unknown;
					field?: unknown;
				} | null;
				const message =
					res.status === 429
						? t.formTooMany
						: typeof body?.error === "string" && body.error
							? body.error
							: t.formFailed;
				failure({
					message,
					status: res.status,
					field: typeof body?.field === "string" ? body.field : undefined,
				});
			}
		} catch {
			if (!ctl.signal.aborted) failure({ message: t.formOffline });
		} finally {
			busy = false;
			form.removeAttribute("aria-busy");
		}
	}

	function onSubmit(e: Event) {
		if (busy) return e.preventDefault();
		if (!validate()) return e.preventDefault();
		const endpoint = opts.endpoint ?? form.getAttribute("action");
		if (!endpoint) return;
		e.preventDefault();
		void send(endpoint);
	}

	form.addEventListener("submit", onSubmit);
	form.addEventListener("input", onInput);
	form.addEventListener("change", onInput);
	return () => {
		ctl.abort();
		form.removeEventListener("submit", onSubmit);
		form.removeEventListener("input", onInput);
		form.removeEventListener("change", onInput);
		form.noValidate = wasNoValidate;
	};
}
