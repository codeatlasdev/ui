import { describe, expect, it } from "bun:test";
import en from "../../src/lib/emoji/data/en.js";
import pt from "../../src/lib/emoji/data/pt-BR.js";
import { emojiLocale, fold, searchEmoji, withTone } from "../../src/lib/emoji/emoji.js";

const chars = (rows: readonly (readonly [string, ...unknown[]])[]) => rows.map((r) => r[0]);

describe("emoji data (#669)", () => {
	it("has more than 1,800 emoji in both locales, none of them a skin-tone swatch or a letter", () => {
		expect(en.emoji.length).toBeGreaterThan(1800);
		expect(pt.emoji.length).toBe(en.emoji.length);
		expect(chars(en.emoji)).not.toContain("🏻");
		expect(chars(en.emoji)).not.toContain("🇦");
		for (const row of en.emoji) expect(row[3]).toBeLessThan(en.groups.length);
	});

	it("names the groups in the locale", () => {
		expect(pt.groups[0]).toBe("smileys e emoções");
		expect(en.groups[0]).toBe("smileys & emotion");
	});
});

describe("searchEmoji (#669)", () => {
	it("finds the red heart by 'coracao' without the accent, in pt-BR", () => {
		expect(chars(searchEmoji(pt, "coracao"))).toContain("❤️");
		expect(chars(searchEmoji(pt, "CORAÇÃO"))).toContain("❤️");
	});

	it("finds it by its English name in en, and by a keyword", () => {
		expect(chars(searchEmoji(en, "red heart"))[0]).toBe("❤️");
		expect(chars(searchEmoji(en, "hello"))).toContain("👋");
	});

	it("needs every word to match", () => {
		const hits = chars(searchEmoji(en, "red heart"));
		expect(hits).toContain("❤️");
		expect(hits).not.toContain("😀");
	});

	it("ranks a name that starts with the query above a loose match", () => {
		const hits = searchEmoji(en, "cat");
		expect(hits[0][1].startsWith("cat")).toBe(true);
	});

	it("gives nothing for an empty or unmatched query", () => {
		expect(searchEmoji(en, "")).toEqual([]);
		expect(searchEmoji(en, "   ")).toEqual([]);
		expect(searchEmoji(en, "zzzzzz")).toEqual([]);
	});

	it("caps the result at the limit", () => {
		expect(searchEmoji(en, "face", 10).length).toBe(10);
	});
});

describe("fold, withTone, emojiLocale (#669)", () => {
	it("fold drops accents and case", () => {
		expect(fold("Coração Pão")).toBe("coracao pao");
	});

	it("withTone picks the variant, keeps the default for none, auto and emoji without variants", () => {
		const wave = en.emoji.find((r) => r[0] === "👋");
		const heart = en.emoji.find((r) => r[0] === "❤️");
		if (!wave || !heart) throw new Error("fixture emoji missing");
		expect(withTone(wave, 1)).toBe("👋🏻");
		expect(withTone(wave, 5)).toBe("👋🏿");
		expect(withTone(wave, "none")).toBe("👋");
		expect(withTone(wave, "auto")).toBe("👋");
		expect(withTone(heart, 3)).toBe("❤️");
	});

	it("emojiLocale maps a regional tag to its built-in language and unknown ones to en", () => {
		expect(emojiLocale("pt-BR")).toBe("pt-BR");
		expect(emojiLocale("pt-PT")).toBe("pt-BR");
		expect(emojiLocale("pt")).toBe("pt-BR");
		expect(emojiLocale("en-GB")).toBe("en");
		expect(emojiLocale("ja")).toBe("en");
	});
});
