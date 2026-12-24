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

// Every expression starts only where its first run starts, so none rescans a long run from each character.
const TOKEN = /(?<![\w-])(?:bearer\s+[\w.~+/=-]+|eyJ[\w-]+\.[\w-]+\.[\w-]+)/gi;
/** A query or fragment value inside any text, a relative address included. */
const QUERY = /([?&#][^=&?#\s"'<>/]+=)[^&#\s"'<>]+/g;
/** `password: "x"`, `"api_key":"x"`, `Authorization: Basic x`: the value of a key that names a secret. */
const SECRET =
	/(?<![\w-])(?=[\w-]*?(?:password|passwd|passphrase|pwd|senha|secret|token|api[-_]?key|authorization|cookie|credential|session[-_]?id))([\w-]+(?:\\?["'])?\s*[:=]\s*)(?!["']?\[)(\\"[^"\\]*\\"|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|(?:(?:basic|bearer|token|apikey)\s+)?[^\s,;&"'}\][]+)/gi;
const EMAIL = /(?<![\w.+-])[\w.+-]+(?:@|%40)[\w-]+(?:\.[\w-]+)+/g;
/** Digit groups with one space (a no-break one too), tab, dot, dash or `%20` between them: a card number and whatever numbers follow it. */
const DIGITS = /(?<![A-Za-z_\d])\d+(?:(?:[ \t\xa0.-]|%20)\d+)*/g;
const CPF = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g;

/**
 * Which consecutive digit groups make a card number: Luhn-valid, 13 to 19 digits, the longest from each start.
 * Part of a longer run must also start as a card does (2 to 6). `[from, to]`, both included.
 */
export function cardSpans(groups: readonly string[]): [number, number][] {
	const spans: [number, number][] = [];
	for (let from = 0; from < groups.length; from++) {
		let digits = "";
		let end = -1;
		for (let to = from; to < groups.length; to++) {
			digits += groups[to];
			if (digits.length > 19) break;
			const whole = from === 0 && to === groups.length - 1;
			if (digits.length >= 13 && (whole || /^[2-6]/.test(digits)) && luhn(digits)) end = to;
		}
		if (end < 0) continue;
		spans.push([from, end]);
		from = end;
	}
	return spans;
}

function redactCards(run: string): string {
	// Even entries are the digit groups, odd ones the separators.
	const parts = run.split(/(%20|\D)/);
	const spans = cardSpans(parts.filter((_, i) => i % 2 === 0));
	for (const [from, to] of spans.reverse()) parts.splice(from * 2, (to - from) * 2 + 1, "[card]");
	return parts.join("");
}

/**
 * Replaces what identifies a person or opens an account with a label: a bearer token or JWT becomes `[token]`,
 * a query value or the value of a secret key (`password`, `token`, `apiKey`…) `[hidden]`, an e-mail `[email]`,
 * a card number (Luhn-valid, 13 to 19 digits) `[card]` and a CPF `[cpf]`.
 */
export function redactPii(text: string): string {
	return text
		.replace(TOKEN, "[token]")
		.replace(QUERY, "$1[hidden]")
		.replace(SECRET, "$1[hidden]")
		.replace(EMAIL, "[email]")
		.replace(DIGITS, redactCards)
		.replace(CPF, "[cpf]");
}

const SECRET_PARAM = /[?&#][\w-]*(?:password|passwd|secret|token|api[-_]?key)=[^&#\s[]/i;

/** A bearer token, a JWT, a secret in a query or a card number: what an analytics event must never carry. */
export function holdsCredential(text: string): boolean {
	return (
		text.search(TOKEN) >= 0 ||
		SECRET_PARAM.test(text) ||
		!!text.match(DIGITS)?.some((run) => cardSpans(run.split(/%20|\D/)).length)
	);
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
