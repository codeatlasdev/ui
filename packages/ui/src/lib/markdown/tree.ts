export type Inline =
	| { t: "text"; v: string }
	| { t: "code"; v: string }
	| { t: "strong" | "em" | "del"; c: Inline[] }
	| { t: "link"; href: string; external: boolean; c: Inline[] }
	| { t: "br" };

export type Align = "left" | "center" | "right" | null;

export type Block =
	| { t: "heading"; depth: 1 | 2 | 3 | 4 | 5 | 6; c: Inline[] }
	| { t: "p"; c: Inline[] }
	| { t: "code"; lang: string; v: string; open: boolean }
	| { t: "quote"; c: Block[] }
	| { t: "list"; ordered: boolean; start: number; items: Block[][] }
	| { t: "table"; align: Align[]; head: Inline[][]; rows: Inline[][][] }
	| { t: "hr" };

/** How deep blocks and marks nest. Each level reads its text again, so what lies deeper stays as written. */
export const MAX_DEPTH = 32;
