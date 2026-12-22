// ─── enhanceForm: a plain <form> made accessible and AJAX-friendly, with no framework ─────────────────
//
// The form is server-rendered markup that submits on its own. This adds what a page can do better with
// script: one message per invalid field (`aria-invalid`, `aria-describedby`), focus on the first
// invalid control, a summary spoken through the shared `announce()` and shown as plain text, a request that keeps the page, and focus on the result.
// Plain TypeScript, no Svelte: a page script imports it from `@codeatlasdev/ui/static` (the same function is exported by `@codeatlasdev/ui/forms`).

import { getGroup } from "../i18n/catalog.js";
import { formsSend } from "../i18n/groups/forms-send.js";
import { announce } from "../utils/announce.js";
import {
	type Control,
	describe,
	describedBy,
	fields,
	invalidMessage,
	isControl,
	jsonBody,
} from "./enhance-form-data.js";
import type { EnhanceFormError, EnhanceFormOptions } from "./enhance-form-types.js";

export type { FieldMessages, ValidityKey } from "./enhance-form-data.js";
export type {
	EnhanceFormError,
	EnhanceFormMessages,
	EnhanceFormOptions,
} from "./enhance-form-types.js";

let seq = 0;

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
	const t = { ...getGroup(formsSend, locale), ...opts.messages };
	const wasNoValidate = form.noValidate;
	const own = new Map<string, { control: Control; error: HTMLElement }>();
	const ctl = new AbortController();
	let busy = false;

	// The form's own checks, one message each, below: the browser's bubbles would show one field at a time.
	form.noValidate = true;

	function say(text: string, state: "sending" | "success" | "error", focus = false) {
		let el = form.querySelector<HTMLElement>("[data-ca-form-status]");
		if (!el) {
			el = document.createElement("p");
			el.className = "ca-sform__status";
			el.setAttribute("data-ca-form-status", "");
			form.append(el);
		}
		el.setAttribute("tabindex", "-1");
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
			describe(control, [...describedBy(control), error.id]);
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
		describe(
			control,
			describedBy(control).filter((id) => id !== error.id)
		);
		error.remove();
		own.delete(key);
	}

	/** Shows or clears the message of `c`; true when it is valid. */
	const check = (c: Control) =>
		c.validity.valid
			? (clearError(c.name), true)
			: (showError(c, invalidMessage(c, opts.fieldMessages, t.fieldInvalid)), false);

	function validate(): boolean {
		const bad = fields(form).filter((c) => !check(c));
		if (!bad.length) return true;
		say(t.errorSummary(bad.length), "error");
		bad[0]?.focus();
		return false;
	}

	function onInput(e: Event) {
		const c = e.target;
		if (c instanceof Element && isControl(c) && own.has(c.name)) check(c);
	}

	/** Leaving a field with a wrong value in it. Towards the submit button, the submit checks: a message would move it away. */
	function onLeave(e: FocusEvent) {
		const c = e.target;
		if (!(c instanceof Element) || !isControl(c) || !c.value) return;
		if (submits().includes(e.relatedTarget as Element)) return;
		if (!c.validity.valid) check(c);
	}

	const submits = () =>
		[...form.elements].filter((el) => el.matches("button:not([type]),[type=submit],[type=image]"));

	/** `aria-disabled`, not `disabled`: that would drop the focus of the button just pressed. A second press is stopped. */
	function setBusy(on: boolean) {
		busy = on;
		for (const el of [form, ...submits()]) {
			const name = el === form ? "aria-busy" : "aria-disabled";
			if (on) el.setAttribute(name, "true");
			else el.removeAttribute(name);
		}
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
		setBusy(true);
		say(t.formSending, "sending");
		const data = new FormData(form);
		const method = (opts.method ?? form.getAttribute("method") ?? "POST").toUpperCase();
		const init: RequestInit = { method, signal: ctl.signal };
		if (opts.json) {
			init.body = JSON.stringify(jsonBody(form, data));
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
					opts.errorMessage?.(body, res.status) ??
					(res.status === 429
						? t.formTooMany
						: typeof body?.error === "string" && body.error
							? body.error
							: t.formFailed);
				failure({
					message,
					status: res.status,
					field: typeof body?.field === "string" ? body.field : undefined,
				});
			}
		} catch {
			if (!ctl.signal.aborted) failure({ message: t.formOffline });
		} finally {
			setBusy(false);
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

	// The abort that stops a request in flight also removes the listeners.
	const on = { signal: ctl.signal };
	form.addEventListener("submit", onSubmit, on);
	form.addEventListener("input", onInput, on);
	form.addEventListener("change", onInput, on);
	if (opts.validateOn === "blur") form.addEventListener("focusout", onLeave, on);
	return () => {
		ctl.abort();
		form.noValidate = wasNoValidate;
	};
}
