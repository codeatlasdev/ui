// ─── PII redaction for what a problem report carries: text, console lines, addresses ─────────

/** Luhn check, so a long number that is not a card (a timestamp, an id) is left alone. */
function luhn(digits: string): boolean {
	let sum = 0;
	for (let i = 0; i < digits.length; i++) {
		let d = Number(digits[digits.length - 1 - i]);
		if (i % 2 === 1) {
			d *= 2;
			if (d > 9) d -= 9;
		}
		sum += d;
	}
	return sum % 10 === 0;
}

const TOKEN = /\bBearer\s+[\w.~+/=-]+|\beyJ[\w-]+\.[\w-]+\.[\w-]+/g;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const CARD = /\b\d(?:[ -]?\d){12,18}\b/g;
const CPF = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g;

/**
 * Replaces what identifies a person with a label: a bearer token or JWT becomes `[token]`, an e-mail
 * `[email]`, a card number (Luhn-valid, 13 to 19 digits) `[card]` and a CPF `[cpf]`.
 */
export function redactPii(text: string): string {
	return text
		.replace(TOKEN, "[token]")
		.replace(EMAIL, "[email]")
		.replace(CARD, (m) => (luhn(m.replace(/\D/g, "")) ? "[card]" : m))
		.replace(CPF, "[cpf]");
}

/**
 * An address safe to keep: credentials and the fragment dropped, every query value hidden (the names stay,
 * they say what the request was), PII in the path redacted. A relative address stays relative.
 */
export function redactUrl(url: string): string {
	let u: URL;
	let relative = false;
	try {
		u = new URL(url);
	} catch {
		u = new URL(url, "http://relative.invalid");
		relative = true;
	}
	const query = new URLSearchParams();
	for (const key of new Set(u.searchParams.keys()))
		for (const _ of u.searchParams.getAll(key)) query.append(key, "[hidden]");
	const search = query.size ? `?${query}` : "";
	return `${relative ? "" : u.origin}${redactPii(u.pathname)}${search}`;
}
