// ─── Looks: the presets gallery ──────────────────────────────────────────────
// A look is a complete starting point: the package default, or one direction of `directions/` in its best dress.
// Picking one replaces the editor state (undoable).

import { compose, directionById } from "./directions";
import { DEFAULT_STATE, type StudioState } from "./studio-state";

export interface Look {
	id: string;
	label: string;
	/** One line: when it fits. */
	blurb: string;
	/** Four swatches for the picker: brand, page, surface, text (dark scheme). */
	swatch: [string, string, string, string];
	state: Partial<StudioState>;
}

/** The curated directions, ordered so the first few already show the range. */
const PICKS = [
	"butter",
	"ink-lime",
	"sorbet",
	"tomato",
	"studio-mono",
	"lagoon",
	"track",
	"court",
	"bone",
];

function look(id: string, label: string, blurb: string, state: StudioState): Look {
	const dark = state.scheme === "dark";
	const c = dark ? state.colors.dark : state.colors.light;
	const swatch: Look["swatch"] = [
		state.brand,
		c.background ?? (dark ? "#14151a" : "#f4f5f7"),
		c.surface ?? (dark ? "#1c1e25" : "#ffffff"),
		c.text ?? (dark ? "#e6e8ee" : "#1a1c22"),
	];
	return { id, label, blurb, swatch, state };
}

export const LOOKS: Look[] = [
	look("atlas", "Atlas", "The package default: solid surfaces, calm blue.", {
		...structuredClone(DEFAULT_STATE),
		scheme: "light",
	}),
	...PICKS.map((id) => {
		const d = directionById(id);
		if (!d) throw new Error(`unknown direction ${id}`);
		return look(id, d.name, d.mood, compose(d));
	}),
];

export const lookById = (id: string): Look | undefined => LOOKS.find((l) => l.id === id);
