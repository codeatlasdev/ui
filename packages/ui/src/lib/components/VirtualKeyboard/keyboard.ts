export type KeyboardLayout = "qwerty" | "numeric";

export type KeyKind = "char" | "accent" | "shift" | "backspace" | "clear" | "space" | "enter";

export interface KeySpec {
	kind: KeyKind;
	/** The character a `char` or `accent` key types. */
	char?: string;
	/** Columns of the row's grid the key takes. */
	span: number;
}

export interface KeyState {
	shift: boolean;
	/** The accent armed for the next letter, or null. */
	accent: string | null;
}

export const IDLE: KeyState = { shift: false, accent: null };

/** Dead-key accents of the Brazilian layout and the combining mark each one adds. */
export const ACCENTS: Record<string, string> = {
	"´": "\u0301",
	"`": "\u0300",
	"^": "\u0302",
	"~": "\u0303",
};

const chars = (s: string, span = 2): KeySpec[] =>
	[...s].map((char) => ({ kind: "char", char, span }));
const accents = [...Object.keys(ACCENTS)].map((char): KeySpec => ({
	kind: "accent",
	char,
	span: 2,
}));

export const LAYOUTS: Record<KeyboardLayout, { columns: number; rows: KeySpec[][] }> = {
	// 20 columns so the half-width keys of the lower rows line up under the ten letters of the upper ones.
	qwerty: {
		columns: 20,
		rows: [
			chars("1234567890"),
			chars("qwertyuiop"),
			chars("asdfghjklç"),
			[{ kind: "shift", span: 3 }, ...chars("zxcvbnm"), { kind: "backspace", span: 3 }],
			[...accents, ...chars("-.@"), { kind: "space", span: 3 }, { kind: "enter", span: 3 }],
		],
	},
	numeric: {
		columns: 3,
		rows: [
			chars("123", 1),
			chars("456", 1),
			chars("789", 1),
			[{ kind: "clear", span: 1 }, ...chars("0", 1), { kind: "backspace", span: 1 }],
		],
	},
};

/** What `key` does to `value`, given the shift and accent in play, with at most `max` characters. */
export function press(
	value: string,
	key: KeySpec,
	state: KeyState,
	max = Number.POSITIVE_INFINITY
): { value: string; state: KeyState } {
	const insert = (text: string) =>
		text.length + value.length > max ? { value, state } : { value: value + text, state: IDLE };
	switch (key.kind) {
		case "shift":
			return { value, state: { ...state, shift: !state.shift } };
		case "accent": {
			const char = key.char as string;
			return { value, state: { ...state, accent: state.accent === char ? null : char } };
		}
		case "backspace":
			return state.accent
				? { value, state: { ...state, accent: null } }
				: { value: Array.from(value).slice(0, -1).join(""), state };
		case "clear":
			return { value: "", state: IDLE };
		case "space":
			// A dead key then space types the accent itself, like a physical Brazilian keyboard.
			return insert(state.accent ?? " ");
		case "char": {
			const typed = state.shift ? (key.char as string).toUpperCase() : (key.char as string);
			if (!state.accent) return insert(typed);
			const composed = (typed + ACCENTS[state.accent]).normalize("NFC");
			return insert(composed.length === 1 ? composed : state.accent + typed);
		}
		default:
			return { value, state };
	}
}
