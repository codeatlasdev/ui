// ─── Personal data in event params ───────────────────────────────────────────
// Analytics events carry behaviour, never identity: an email, a phone number or a tax id in a param
// blocks the whole event instead of leaking to a third party.

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]{2,}/;
/** 10 to 15 digits, optionally with +, spaces, dots, dashes and a bracketed area code: BR and E.164 phones. */
const PHONE =
	/(?<![\d.])(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,3}\)|\d{2,3})[\s.-]?\d{3,5}[\s.-]?\d{4}(?![\d.])/;
const CPF = /(?<!\d)\d{3}\.\d{3}\.\d{3}-\d{2}(?!\d)/;
const CNPJ = /(?<!\d)\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}(?!\d)/;
const PII_KEY = /^(e?-?mail|phone|tel|telefone|celular|mobile|whatsapp|cpf|cnpj)$/i;

/**
 * Path of the first personal datum in `value` (`"items.1.note"`), or `undefined`. Strings are matched
 * for emails, phone numbers, CPF and CNPJ; a key named `email`, `phone`, `telefone`, `cpf`... is
 * flagged whatever its value. Numbers and booleans are never matched by value (prices, quantities, ids).
 */
export function findPii(value: unknown, path = ""): string | undefined {
	if (typeof value === "string")
		return EMAIL.test(value) || PHONE.test(value) || CPF.test(value) || CNPJ.test(value)
			? path
			: undefined;
	if (value === null || typeof value !== "object") return undefined;
	for (const [k, v] of Object.entries(value)) {
		const at = path ? `${path}.${k}` : k;
		if (PII_KEY.test(k)) return at;
		const found = findPii(v, at);
		if (found !== undefined) return found;
	}
	return undefined;
}
