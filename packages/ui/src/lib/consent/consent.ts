// ─── Consent screen helpers: pure, so they test without a DOM ─────────────────

export type Risk = "low" | "medium" | "high";

const ORDER: Record<Risk, number> = { low: 0, medium: 1, high: 2 };

/**
 * The host a redirect address sends the browser to, as the browser reads it: a user name in front of
 * the host is dropped (`https://claude.ai@evil.example` is `evil.example`) and an international name comes
 * back as punycode, so a look-alike is not hidden. Empty when the text is not an address.
 */
export function hostOf(uri: string): string {
	try {
		return new URL(uri).host;
	} catch {
		return "";
	}
}

/** The most serious level in a permission list (`low` when empty). */
export function highestRisk(items: readonly { risk: Risk }[]): Risk {
	let top: Risk = "low";
	for (const { risk } of items) if (ORDER[risk] > ORDER[top]) top = risk;
	return top;
}
