import type { CatTone } from "@codeatlasdev/ui";

export type CoffeeId =
	| "espresso"
	| "serra"
	| "huila"
	| "yirga"
	| "antigua"
	| "kirinyaga"
	| "sumatra"
	| "decaf";
export type Pattern = "rings" | "hills" | "stripes" | "sun" | "peak" | "dots" | "waves" | "moon";
export type Roast = "light" | "medium" | "dark";

export interface Coffee {
	id: CoffeeId;
	name: string;
	origin: string;
	process: string;
	roast: Roast;
	/** 1 (palest) to 5 (darkest). */
	depth: 1 | 2 | 3 | 4 | 5;
	notes: string;
	/** Roasted kilos on the shelf. */
	stock: number;
	/** Below this the coffee needs a batch. */
	par: number;
	/** USD per roasted kilo. */
	price: number;
	tone: CatTone;
	pattern: Pattern;
}
