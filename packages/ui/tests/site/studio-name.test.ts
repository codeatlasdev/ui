import "../_helpers/studio-package.js";
import { describe, expect, it } from "bun:test";
const { LOOKS } = await import("../../../../site/src/components/theme/looks.js");
const { randomLook } = await import("../../../../site/src/components/theme/generate.js");
const { directionOf } = await import("../../../../site/src/components/theme/directions/index.js");
const { contrastWords, stepLook, themeName } =
	await import("../../../../site/src/components/theme/studio-name.js");
import {
	decodeState,
	encodeState,
	FRESH_STATE,
} from "../../../../site/src/components/theme/studio-state.js";

describe("theme name", () => {
	it("keeps a look's name through a share link", () => {
		for (const look of LOOKS) {
			const shared = decodeState(encodeState(look.state as typeof FRESH_STATE));
			expect(themeName(shared!)).toBe(look.label);
		}
	});

	it("keeps a surprise theme's direction name after a change of corners", () => {
		const theme = randomLook(7);
		const name = directionOf(theme)!.name;
		expect(themeName(theme)).toBe(name);
		expect(themeName({ ...theme, radius: 0 })).toBe(name);
	});

	it("names an edited theme from its colour and corners, not as the look", () => {
		const edited = { ...FRESH_STATE, brand: "#d63a3a", radius: 0 };
		expect(themeName(FRESH_STATE)).toBe("Starting theme");
		expect(themeName(edited)).toBe("Sharp Red");
		expect(themeName({ ...edited, radius: 1.8 })).toBe("Round Red");
	});
});

describe("stepping through looks", () => {
	const first = LOOKS[0]!;
	const last = LOOKS[LOOKS.length - 1]!;

	it("enters at either end from a theme that is no look", () => {
		expect(stepLook(FRESH_STATE, 1)).toEqual(first.state as typeof FRESH_STATE);
		expect(stepLook(FRESH_STATE, -1)).toEqual(last.state as typeof FRESH_STATE);
	});

	it("wraps around", () => {
		expect(stepLook(last.state as typeof FRESH_STATE, 1)).toEqual(stepLook(FRESH_STATE, 1));
	});
});

describe("contrast in plain words", () => {
	const finding = { scheme: "dark" as const, role: "text", min: 4.5 };

	it("names only what fails in the scheme on screen", () => {
		const words = contrastWords(
			[
				{ ...finding, label: "Body text on cards", ratio: 3.94, pass: false },
				{ ...finding, scheme: "light", label: "Body text on page", ratio: 2, pass: false },
			],
			"dark"
		);
		expect(words).toEqual(["Body text on cards is hard to read: 3.9:1, it needs 4.5:1."]);
		expect(contrastWords([{ ...finding, label: "x", ratio: 7, pass: true }], "dark")).toEqual([]);
	});
});
