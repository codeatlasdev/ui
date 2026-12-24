import { describe, expect, it } from "bun:test";
import { buildCatalog } from "../../src/cli/check/catalog.ts";
import { checkSource } from "../../src/cli/check/source.ts";
import { kindFix, wrongKind } from "../../src/cli/check/value-kinds.ts";

// #2292: the dashboard recipe passed `label` to a `KpiCard` whose prop is `title`. The card forwards the rest to
// `<svelte:element>`, which took any name, and nobody said that `title` was missing: four numbers with no name.
const prop = (name: string, optional = true) => ({ name, optional });
const component = (
	name: string,
	props: object[],
	snippets: object[],
	rest?: string[],
	parent?: string
) => ({ name, import: "@codeatlasdev/ui", props, snippets, rest, extends: parent }) as never;
const catalog = buildCatalog({
	manifest: {
		components: [
			component(
				"KpiCard",
				[prop("title", false), prop("value", false), prop("hint")],
				[prop("chart")],
				["svelte:element"],
				"Omit<ComponentProps<typeof Card>, 'gap' | 'title'>"
			),
			component(
				"Card",
				[prop("title"), prop("gap"), prop("padding")],
				[],
				["svelte:element"],
				"ComponentProps<typeof Surface>"
			),
			component("Surface", [prop("elevation")], [], ["svelte:element"]),
			component("Stack", [prop("gap"), prop("as")], [prop("children")], ["svelte:element"]),
			component("Menu", [prop("open")], [prop("trigger", false), prop("children", false)]),
		],
		exports: [],
	},
	parts: { components: [] },
	packageExports: ["."],
});
const found = (markup: string) =>
	checkSource(
		"a.svelte",
		`<script>import { KpiCard, Menu, Stack } from "@codeatlasdev/ui"; let { title, rest } = $props();</script>\n${markup}`,
		catalog,
		{ guard: false }
	).map((f) => `${f.rule} ${f.measured}`);

describe("missing-prop", () => {
	it("names every required prop the tag does not pass, and the wrong name it did", () => {
		expect(found('<KpiCard label="Revenue" value="1" />')).toEqual([
			"missing-prop `KpiCard` needs `title`",
			"unknown-prop `KpiCard` has no prop `label`",
		]);
		expect(found("<KpiCard />")).toEqual(["missing-prop `KpiCard` needs `title`, `value`"]);
	});

	it("accepts a shorthand, a binding, a spread, and snippets given either way", () => {
		for (const ok of [
			"<KpiCard {title} value={1} />",
			"<KpiCard bind:title value={1} />",
			"<KpiCard {...rest} />",
			"<Menu>{#snippet trigger()}Open{/snippet}<p>Item</p></Menu>",
			"<Menu {trigger} {children} />",
		])
			expect([ok, found(ok)]).toEqual([ok, []]);
	});

	it("reports content that is only space or a comment", () => {
		expect(found("<Menu>{#snippet trigger()}Open{/snippet}\n<!-- soon -->\n</Menu>")).toEqual([
			"missing-prop `Menu` needs `children`",
		]);
	});
});

describe("unknown-prop on a component that can be any element", () => {
	it("takes the props of the components it extends, less the ones it omits", () => {
		expect(found('<KpiCard title="A" value="1" padding="sm" elevation={2} />')).toEqual([]);
		expect(found('<KpiCard title="A" value="1" gap="md" />')).toEqual([
			"unknown-prop `KpiCard` has no prop `gap`",
		]);
	});

	it("takes the attributes of HTML and refuses a name no element has", () => {
		expect(found('<Stack direction="row" />')).toEqual([
			"unknown-prop `Stack` has no prop `direction`",
		]);
		for (const ok of [
			'<Stack id="a" />',
			'<Stack as="form" action="/x" />',
			'<Stack as="button" type="button" />',
			'<Stack as="svg" viewBox="0 0 1 1" />',
			'<Stack as={rest} viewBox="0 0 1 1" />',
		])
			expect([ok, found(ok)]).toEqual([ok, []]);
	});
});

describe("a literal value outside the prop's type (#2797)", () => {
	const typed = (name: string, type: string, def?: string) => ({
		name,
		type,
		default: def,
		optional: true,
	});
	const values = buildCatalog({
		manifest: {
			components: [
				component(
					"Button",
					[
						typed("variant", "ButtonVariant | 'text'", "'filled'"),
						typed("size", "'sm' | 'md' | 'lg'", "'md'"),
						typed("type", "string | 'button' | (string & {})"),
						typed("level", "1 | 2"),
						typed("gap", "Responsive<Space>"),
						typed("tone", "Tone"),
					],
					[],
					["button"]
				),
				component(
					"Grid",
					[typed("as", "T", "'div' as T"), typed("columns", "number")],
					[],
					["svelte:element"]
				),
			],
			exports: [
				{
					name: "ButtonVariant",
					import: "@codeatlasdev/ui",
					signature: 'type ButtonVariant = "filled" | "ghost";',
				},
				{ name: "Space", import: "@codeatlasdev/ui", signature: "type Space = 0 | 1 | 2;" },
			],
		},
		parts: { components: [] },
		packageExports: ["."],
	});
	const run = (markup: string) =>
		checkSource(
			"a.svelte",
			`<script>import { Button, Grid } from "@codeatlasdev/ui"; let { v, rest } = $props();</script>\n${markup}`,
			values,
			{ guard: false }
		);

	it("lists the allowed values and the closest one", () => {
		const [variant, ...more] = run('<Button variant="primary">A</Button>');
		expect(more).toEqual([]);
		expect(variant?.measured).toBe("`Button` `variant` does not take 'primary'");
		expect(variant?.fix).toBe(
			"`variant` takes 'filled', 'ghost' or 'text'. Use 'filled' (the default)."
		);
		expect(run('<Button size="large">A</Button>')[0]?.fix).toContain("Use 'lg'");
		expect(run("<Button level={3}>A</Button>")[0]?.fix).toContain("{1} or {2}");
		expect(run("<Button gap={7}>A</Button>")).toHaveLength(1);
		expect(run('<Button size={"full"} {...rest}>A</Button>')).toEqual([]);
		expect(run('<Button {...rest} size="full">A</Button>')).toHaveLength(1);
	});

	it("says nothing about what it cannot judge", () => {
		for (const ok of [
			'<Button variant="ghost" size="sm" type="whatever" level={2} gap={1}>A</Button>',
			"<Button variant={v}>A</Button>",
			'<Button variant="{v}">A</Button>',
			'<Button size="x{v}">A</Button>',
			'<Button tone="loud">A</Button>',
			"<Button gap={{ md: 2 }}>A</Button>",
		])
			expect([ok, run(ok)]).toEqual([ok, []]);
	});

	it("judges an attribute by the element the component renders by default", () => {
		expect(run("<Grid cols={3} />").map((f) => f.measured)).toEqual(["`Grid` has no prop `cols`"]);
		expect(run("<Grid cols={3} />")[0].fix).toBe("Use `columns`.");
		expect(run('<Grid as="textarea" cols="3" />')).toEqual([]);
	});
});

describe("unknown-prop: an invented event handler", () => {
	const events = buildCatalog({
		manifest: {
			components: [
				component(
					"Select",
					[..."abcdefghijkl".split("").map((n) => prop(n)), prop("onopen"), prop("onchange")],
					[]
				),
			],
			exports: [],
		},
		parts: { components: [] },
		packageExports: ["."],
	});
	const fixOf = (attr: string) =>
		checkSource(
			"a.svelte",
			`<script>import { Select } from "@codeatlasdev/ui";</script>\n<Select ${attr}={save} />`,
			events,
			{ guard: false }
		)[0]?.fix;

	it("names the real event it stands for", () => {
		expect(fixOf("onValueChange")).toBe("Use `onchange`.");
		expect(fixOf("onOpenChange")).toBe("Use `onchange` or `onopen`.");
	});

	it("lists the events first when none is close", () => {
		expect(fixOf("onPick")).toContain("takes `onopen`, `onchange`, `a`");
	});
});

// #2426: `counter={4000}` holds no value of `boolean | { max?: number }` and passed.
describe("a literal of a kind the type cannot hold", () => {
	const types = new Map([["Counter", "type Counter = boolean | { max?: number; from?: number };"]]);

	it("is refused, with the object form for a max", () => {
		expect(wrongKind("boolean | { max?: number; from?: number }", types, 4000)).toBe("a number");
		expect(wrongKind("Counter", types, "4000")).toBe("a string");
		expect(wrongKind("boolean", types, "false")).toBe("a string");
		expect(kindFix("counter", 4000, "boolean | { max?: number; from?: number }", types)).toContain(
			"counter={{ max: 4000 }}"
		);
	});

	it("leaves a type it cannot decide, and a kind it holds", () => {
		for (const type of ["number | { max: number }", "Unknown", "Snippet<[number]> | boolean", "T"])
			expect(wrongKind(type, types, 4000), type).toBeNull();
		expect(wrongKind("'a' | (string & {})", types, "b")).toBeNull();
		expect(wrongKind("number", types, 3)).toBeNull();
	});
});
