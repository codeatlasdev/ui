/** One row of a dataset: character, name, keywords (space-joined), group index, five skin variants (light to dark) or 0. */
export type EmojiRow = readonly [
	char: string,
	name: string,
	keywords: string,
	group: number,
	skins: readonly string[] | 0,
];

/** The emoji of one locale, as `emojiData(locale)` resolves it. */
export interface EmojiDataset {
	/** Group names, in display order. */
	groups: readonly string[];
	/** Every emoji, in display order. */
	emoji: readonly EmojiRow[];
}

/** An app-supplied emoji (a team's own, a community sticker) shown above the standard groups. */
export interface CustomEmoji {
	id: string;
	name: string;
	url: string;
}

/** What `onpick` receives. `emoji` is the character; for a custom emoji it is `:id:` and `custom` is set. */
export interface EmojiPick {
	emoji: string;
	/** Localised name ("coração vermelho"). */
	name: string;
	custom?: CustomEmoji;
}

/** `none`: the yellow default. 1 to 5: light to dark. `auto`: the reader's last choice, kept in storage. */
export type SkinTone = "auto" | "none" | 1 | 2 | 3 | 4 | 5;
