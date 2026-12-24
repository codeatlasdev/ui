// A colour or placeholder from data never writes a second declaration or loads a URL; CSS colours stay.
import { describe, expect, it } from "bun:test";
import { type Component, createRawSnippet } from "svelte";
import { render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import RankedBar from "../charts/RankedBar.svelte";
import SegmentedBar from "../charts/SegmentedBar.svelte";
import Badge from "../components/Badge/Badge.svelte";
import Chip from "../components/Chip/Chip.svelte";
import CardChip from "../components/Kanban/CardChip.svelte";
import Kanban from "../components/Kanban/Kanban.svelte";
import Select from "../components/Select/Select.svelte";
import SwatchGroup from "../components/SwatchGroup/SwatchGroup.svelte";
import TableGroupRow from "../components/Table/TableGroupRow.svelte";
import ToggleGroup from "../components/ToggleGroup/ToggleGroup.svelte";
import TrendLine from "../components/TrendLine/TrendLine.svelte";
import { placeholderBackground } from "./image.ts";
import { safeColor } from "./safe-color.ts";

const HOSTILE = [
	"red;position:fixed;inset:0;z-index:9999;background:url(https://evil.test/x)",
	"url(https://evil.test/x)",
	"red) url(https://evil.test/x",
	"red/*",
	"red}body{display:none",
	"u\\72l(https://evil.test/x)",
	'image-set("https://evil.test/x" 1x)',
];
const HONEST = [
	"red",
	"#7c3aed",
	"var(--ca-brand-main)",
	"var(--x, oklch(0.6 0.2 25 / 50%))",
	"oklch(0.6 0.2 25)",
	"color-mix(in oklab, var(--ca-brand-main) 40%, transparent)",
	"rgb(1, 2, 3)",
];

const text = createRawSnippet(() => ({ render: () => "<span>x</span>" }));
type Case = [name: string, component: unknown, props: (color: string) => object];
const CASES: Case[] = [
	["Badge", Badge, (color) => ({ tone: "custom", color, children: text })],
	["Chip", Chip, (color) => ({ variant: "custom", color, label: "A" })],
	["SwatchGroup", SwatchGroup, (color) => ({ items: [{ value: "a", color }] })],
	[
		"Select",
		Select,
		(color) => ({ label: "S", value: "a", options: [{ value: "a", label: "A", color }] }),
	],
	[
		"ToggleGroup",
		ToggleGroup,
		(color) => ({ "aria-label": "T", items: [{ value: "a", label: "A", color }] }),
	],
	["CardChip", CardChip, (dot) => ({ dot, children: text })],
	["TableGroupRow", TableGroupRow, (accent) => ({ accent, colspan: 2 })],
	["TrendLine", TrendLine, (color) => ({ color, data: [1, 2, 3] })],
	["RankedBar", RankedBar, (color) => ({ items: [{ label: "A", value: 1, color }] })],
	["SegmentedBar", SegmentedBar, (color) => ({ items: [{ label: "A", value: 1, color }] })],
	[
		"Kanban",
		Kanban,
		(color) => ({
			columns: [{ id: "a", label: "A", color, items: [] }],
			getId: (c: { id: string }) => c.id,
			cardName: () => "Card",
			card: text,
		}),
	],
];

const styles = () =>
	[...document.body.querySelectorAll("[style]")].map((el) => el.getAttribute("style")).join("|");

describe("colours from data", () => {
	for (const [name, component, props] of CASES)
		it(`${name}: one value or nothing`, () => {
			for (const color of [...HONEST, ...HOSTILE]) {
				const r = render(component as Component<Record<string, unknown>>, props(color) as never);
				if (HONEST.includes(color)) expect(styles()).toContain(color);
				else expect(styles()).not.toMatch(/evil\.test|position|display|\/\*/);
				r.unmount();
				document.body.replaceChildren();
			}
		});

	it("keeps CSS colours and drops the rest", () => {
		for (const color of HONEST) expect(safeColor(color, "t")).toBe(color);
		for (const color of HOSTILE) expect(safeColor(color, "t")).toBeUndefined();
	});

	it("placeholder: a colour, or an image URL quoted and escaped", () => {
		expect(placeholderBackground("#eee")).toBe("#eee");
		expect(placeholderBackground("red;position:fixed")).toBeUndefined();
		expect(placeholderBackground('/a");x:y\n.png')).toBe(
			'url("/a%22);x:y%0A.png") center / cover no-repeat'
		);
	});
});
