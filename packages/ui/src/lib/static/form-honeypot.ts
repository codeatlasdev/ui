// ─── formHoneypot: a trap field for bots in a `staticForm()` (#2081) ───────────────────────────────────────────
// Its own entry, `@codeatlasdev/ui/static/form-honeypot`, so a page without it pays nothing in `./static`.
import { escapeHtml } from "../utils/html.js";
import { attrs } from "./html.js";

/**
 * A field no person fills: off-screen, `aria-hidden`, out of the Tab order and never autofilled, so only a bot that
 * fills every input writes it. Put it in `staticForm({ fields })`; the endpoint drops a submission whose `name` is
 * not empty (the kit only writes the field, and a bot posts without running any script).
 */
export function formHoneypot(name = "website", label = "Leave this field empty"): string {
	const input = attrs({ name, type: "text", tabindex: -1, autocomplete: "off" });
	return `<div class="ca-sform__trap" aria-hidden="true"><label>${escapeHtml(label)}<input${input}></label></div>`;
}
