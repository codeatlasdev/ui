// The conversation the inbox opens on: a cracked buckle, from the first message to the open question.
import type { Message } from "./types";

/** Kind, author, time, text. */
export type Row = [Message["kind"], string, string, string];

export const buckle: Row[] = [
	[
		"in",
		"Priya Raman",
		"10:12",
		"Hi, the top buckle on one of my Harbour panniers cracked this morning.",
	],
	[
		"in",
		"Priya Raman",
		"10:13",
		"It's from order NB-4182, delivered on the 12th. I've only used it for eight days.",
	],
	[
		"out",
		"Theo Brandt",
		"10:21",
		"Sorry about that, Priya. Is it the red release that broke, or the black clip it snaps into?",
	],
	[
		"in",
		"Priya Raman",
		"10:26",
		"The black clip. It split where the strap threads through. The red release is fine.",
	],
	["note", "Theo", "10:29", "Third cracked clip from the November batch. Spares are on shelf B3."],
	[
		"out",
		"Theo Brandt",
		"10:31",
		"Thanks, that helps. The two-year warranty covers it, so there is nothing to pay.",
	],
	["in", "Priya Raman", "10:38", "Great. Do I have to send the whole bag back?"],
	[
		"in",
		"Priya Raman",
		"10:40",
		"I ride to work with it, so is there a quick fix? Happy to fit a part myself.",
	],
];
