import { storageGet, storageSet } from "../utils/local-storage.js";
import type { EmojiDataset, EmojiRow, SkinTone } from "./types.js";

type Loader = () => Promise<{ default: EmojiDataset }>;
const loaders: Record<string, Loader> = {
	en: () => import("./data/en.js"),
	"pt-BR": () => import("./data/pt-BR.js"),
};
const loaded = new Map<string, Promise<EmojiDataset>>();

/** The built-in locale closest to `locale`: `pt-BR` and `pt-PT` both give `pt-BR`, anything unknown `en`. */
export function emojiLocale(locale: string): string {
	if (Object.hasOwn(loaders, locale)) return locale;
	const base = locale.toLowerCase().split("-")[0];
	return Object.keys(loaders).find((l) => l.toLowerCase().split("-")[0] === base) ?? "en";
}

/**
 * The emoji of a locale (names and search keywords included), loaded on first use as its own chunk, once
 * per locale. Nothing here is in the core bundle: import this subpath, or open an `EmojiPicker`, to pay for it.
 */
export function emojiData(locale = "en"): Promise<EmojiDataset> {
	const id = emojiLocale(locale);
	let p = loaded.get(id);
	if (!p) {
		p = loaders[id]().then((m) => m.default);
		loaded.set(id, p);
	}
	return p;
}

/** Lowercase and without accents, so "coracao" finds "coração". */
export const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * Emoji whose name or keywords match every word of `query` (accents and case ignored), best first: a name that
 * starts with the query, then a word of the name, then a keyword, then any substring. Empty query: nothing.
 */
export function searchEmoji(data: EmojiDataset, query: string, limit = 400): EmojiRow[] {
	const words = fold(query).split(/\s+/).filter(Boolean);
	if (words.length === 0) return [];
	const scored: [number, number, EmojiRow][] = [];
	data.emoji.forEach((row, i) => {
		const name = fold(row[1]);
		const keys = fold(row[2]);
		let score = 0;
		for (const w of words) {
			let s: number;
			if (name.startsWith(w)) s = 4;
			else if (name.includes(` ${w}`)) s = 3;
			else if (keys.split(" ").includes(w) || keys.includes(` ${w}`) || keys.startsWith(w)) s = 2;
			else if (name.includes(w) || keys.includes(w)) s = 1;
			else return;
			score += s;
		}
		scored.push([score, i, row]);
	});
	return scored
		.sort((a, b) => b[0] - a[0] || a[1] - b[1])
		.slice(0, limit)
		.map((s) => s[2]);
}

/** The character of `row` in a skin tone (1 light to 5 dark); the default for `none` or an emoji with no variants. */
export function withTone(row: EmojiRow, tone: SkinTone): string {
	if (tone === "auto" || tone === "none" || row[4] === 0) return row[0];
	return row[4][tone - 1] ?? row[0];
}

const RECENTS_KEY = "ca-ui.emoji.recents";
const TONE_KEY = "ca-ui.emoji.tone";

/** The picked emoji, newest first (the characters, or `:id:` for a custom one). */
export function readRecents(): string[] {
	const v = storageGet<unknown>(RECENTS_KEY, []);
	return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

/** Puts `emoji` first in the stored recents and keeps at most `max`; returns the new list. */
export function pushRecent(emoji: string, max = 24): string[] {
	const next = [emoji, ...readRecents().filter((e) => e !== emoji)].slice(0, Math.max(0, max));
	storageSet(RECENTS_KEY, next);
	return next;
}

/** The skin tone the reader last chose (`none` when they never did). */
export function readTone(): Exclude<SkinTone, "auto"> {
	const v = storageGet<unknown>(TONE_KEY, "none");
	return v === 1 || v === 2 || v === 3 || v === 4 || v === 5 ? v : "none";
}

export function writeTone(tone: Exclude<SkinTone, "auto">): void {
	storageSet(TONE_KEY, tone);
}
