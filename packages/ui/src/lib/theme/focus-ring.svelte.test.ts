import { afterEach, describe, expect, it } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { settled } from "../../../tests/settled";
import Harness from "./FocusRing.test.svelte";

// #1229: component focus rules move to the one focus system in base.css (the ratchet in lint:tokens
// counts what is left). A rule that only restated the base ring goes, and the ring must not move:
// this reads the computed ring of every such element, focused from the keyboard, against a baseline
// captured before the move. Regenerate only for an intended look change:
// VITE_CA_FOCUS_CAPTURE=1 bun run test:browser -- src/lib/theme/focus-ring
const BASELINE = "src/lib/theme/focus-ring.baseline.json";
const capture = import.meta.env.VITE_CA_FOCUS_CAPTURE === "1";

const PROPS = [
	"outlineStyle",
	"outlineWidth",
	"outlineColor",
	"outlineOffset",
	"borderTopLeftRadius",
	"borderBottomRightRadius",
	"boxShadow",
] as const;

type Part = "inline" | "dialog" | "range" | "month" | "docs";
const TARGETS: Record<Part, Record<string, string>> = {
	inline: {
		button: ".ca-btn",
		"icon-button": ".ca-icon-btn",
		"shell-brand": ".ca-shell-brand",
		"link-card": ".ca-link-card",
		"date-trigger": ".ca-date__trigger",
		"date-clear": ".ca-date__clear",
		"cal-nav": ".ca-cal__nav",
		"cal-day": '.ca-cal__day[tabindex="0"]',
		"seg-item": ".ca-seg__item",
		"toggle-item": ".ca-toggle-group__item",
		"audio-scrub": ".ca-audio__scrub",
		"audio-rate": ".ca-audio__rate",
		"surface-interactive": ".ca-surface[data-interactive]",
	},
	dialog: { "layer-close": ".ca-layer-close" },
	range: { "date-preset": ".ca-date__preset" },
	month: { "month-cell": ".ca-mp__month" },
	docs: {
		"docs-pager-link": ".ca-docs-pager__link",
		"docs-action-link": ".ca-docs-actions > a",
		"docs-action-button": ".ca-docs-actions > button",
	},
};

const html = document.documentElement;
const collected: Record<string, Record<string, string>> = {};

afterEach(async () => {
	html.classList.remove("dark");
	if (capture) await commands.writeFile(BASELINE, `${JSON.stringify(collected, null, "\t")}\n`);
});

/** Focus `el` the way a keyboard user would land on it, so `:focus-visible` matches. */
async function keyboardFocus(el: HTMLElement, name: string) {
	await userEvent.keyboard("{Shift}");
	el.focus({ preventScroll: true });
	expect(el.matches(":focus-visible"), `${name}: not :focus-visible`).toBe(true);
}

for (const part of Object.keys(TARGETS) as Part[])
	for (const dark of [false, true])
		describe(`focus ring (#1229): ${part}`, () => {
			it(`${dark ? "dark" : "light"}: every ring equals the baseline`, async () => {
				html.classList.toggle("dark", dark);
				await render(Harness, { part });
				await settled();
				const got: Record<string, string> = {};
				for (const [name, sel] of Object.entries(TARGETS[part])) {
					const el = document.querySelector<HTMLElement>(sel);
					expect(el, `${name}: no element matches ${sel}`).not.toBeNull();
					await keyboardFocus(el as HTMLElement, name);
					const cs = getComputedStyle(el as HTMLElement) as CSSStyleDeclaration &
						Record<string, string>;
					got[name] = PROPS.map((p) => `${p}=${cs[p]}`).join(" ");
				}
				const key = `${part}/${dark ? "dark" : "light"}`;
				if (capture) {
					collected[key] = got;
					return;
				}
				const want = JSON.parse(await commands.readFile(BASELINE))[key];
				expect(want, `no baseline for ${key}`).toBeDefined();
				expect(got).toEqual(want);
				void page;
			});
		});
