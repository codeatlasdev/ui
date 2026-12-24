// ─── Personal data in event params ───────────────────────────────────────────
// Analytics events carry behaviour, never identity: an email, a phone number, a tax id or a credential in a
// param blocks the whole event instead of leaking to a third party.

import { holdsCredential } from "../feedback/redact.js";

// Starts only where a run starts: from every character it would take time with the square of the length.
const EMAIL = /(?<![^\s@])[^\s@]+@[^\s@]+\.[^\s@]{2}/;
/** 10 to 15 digits, optionally with +, spaces, dots, dashes and a bracketed area code: BR and E.164 phones. */
const PHONE =
	/(?<![\d.])(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,3}\)|\d{2,3})[\s.-]?\d{3,5}[\s.-]?\d{4}(?![\d.])/;
const CPF = /(?<!\d)\d{3}\.\d{3}\.\d{3}-\d{2}(?!\d)/;
const CNPJ = /(?<!\d)\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}(?!\d)/;
const PII_KEY =
	/^(e?-?mail|phone|tel|telefone|celular|mobile|whatsapp|cpf|cnpj|password|passwd|senha)$/i;

const personal = (s: string) =>
	EMAIL.test(s.replaceAll("%40", "@")) ||
	PHONE.test(s) ||
	CPF.test(s) ||
	CNPJ.test(s) ||
	holdsCredential(s);

/**
 * Path of the first personal datum in `value` (`"items.1.note"`), or `undefined`. Strings are matched
 * for emails, phone numbers, CPF, CNPJ, card numbers, bearer tokens, JWTs and secrets in a query; a key named `email`, `phone`, `telefone`, `cpf`, `password`... is
 * flagged whatever its value. Numbers and booleans are never matched by value (prices, quantities, ids).
 */
export function findPii(value: unknown, path = ""): string | undefined {
	if (typeof value === "string") return personal(value) ? path : undefined;
	if (value === null || typeof value !== "object") return undefined;
	for (const [k, v] of Object.entries(value)) {
		const at = path ? `${path}.${k}` : k;
		if (PII_KEY.test(k)) return at;
		const found = findPii(v, at);
		if (found !== undefined) return found;
	}
	return undefined;
}
