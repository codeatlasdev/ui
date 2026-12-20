import { describe, expect, it } from "bun:test";
import { consentScreen } from "../../src/lib/i18n/groups/consentScreen.js";
import { feedbackPanel } from "../../src/lib/i18n/groups/feedbackPanel.js";
import { helpOffer } from "../../src/lib/i18n/groups/helpOffer.js";

/** Every string a group says in a locale, with function messages called on sample values. */
function words(node: unknown): string[] {
	if (typeof node === "string") return [node];
	if (typeof node === "function")
		return [String((node as (...a: unknown[]) => unknown)("Ana", "Wi", 3, 4))];
	if (node && typeof node === "object") return Object.values(node).flatMap(words);
	return [];
}

describe("help offer copy", () => {
	const table = helpOffer.builtin["pt-BR"] as Record<string, string>;
	it("has a line for each signal in pt-BR and en", () => {
		for (const t of [helpOffer.builtin["pt-BR"], helpOffer.builtin.en] as Record<
			string,
			string
		>[]) {
			expect(t.rageClick.length).toBeGreaterThan(10);
			expect(t.invalidSubmit.length).toBeGreaterThan(10);
		}
	});
	it("never says ao vivo nor promises a person on the other end", () => {
		for (const w of words(table)) {
			expect(w).not.toMatch(/ao vivo/i);
			expect(w).not.toMatch(/\b(atendente|humano|agora mesmo)\b/i);
		}
	});
});

describe("pt-BR copy of the new groups", () => {
	it("no group says ao vivo", () => {
		for (const g of [helpOffer, feedbackPanel, consentScreen])
			for (const w of words(g.builtin["pt-BR"])) expect(w).not.toMatch(/ao vivo/i);
	});
});
