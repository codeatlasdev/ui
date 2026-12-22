import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { TemplateNode } from "./guard-template.ts";
import { svelteParser } from "./svelte-parse.ts";

/** A source of the kit in this repository, from the repository root. */
export const KIT_SOURCE = /(?:^|\/)packages\/ui\/src\/lib\//;

/** Whether `cwd` is the kit's own package (`@codeatlasdev/ui`), whose sources may use native controls. */
export function isKitPackage(cwd: string): boolean {
	try {
		return (
			(JSON.parse(readFileSync(join(cwd, "package.json"), "utf8")) as { name?: unknown }).name ===
			"@codeatlasdev/ui"
		);
	} catch {
		return false;
	}
}

/** What to use instead of a native control, by `<input type>` (a `<select>` is the key `select`). */
const NATIVE_CONTROLS: Record<string, string> = {
	select: "Select (or Combobox for a searchable list)",
	time: "TimeField (or TimePicker)",
	date: "DateField (or DatePicker)",
	"datetime-local": "DateField with TimeField (or DatePicker)",
	month: "MonthPicker",
	week: "DatePicker",
	number: "NumberField",
	range: "SliderField",
	checkbox: "Checkbox (or Switch for an on/off setting)",
	radio: "RadioGroup",
	color: "ColorField",
};

/** A `<button>` with no class, no style, no spread and no `button` rule in the file: it draws nothing of its own (#2240). */
function isBareButton(n: TemplateNode, styles: string): boolean {
	const drawn = n.attributes?.some(
		(a) =>
			/^(?:Spread|Class|Style|Attach)/.test(a.type) ||
			a.name === "class" ||
			a.name === "style" ||
			a.name === "id"
	);
	return n.name === "button" && !drawn && !/(?:^|[\s,>+~(}])button\b/.test(styles);
}

/** The native controls of a template: where each starts and what the kit offers instead. */
export function nativeControls(src: string): { index: number; control: string; use: string }[] {
	const out: { index: number; control: string; use: string }[] = [];
	const styles = [...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
	const walk = (node: unknown) => {
		if (!node || typeof node !== "object") return;
		if (Array.isArray(node)) {
			for (const c of node) walk(c);
			return;
		}
		const n = node as TemplateNode;
		if (n.type === "RegularElement" && isBareButton(n, styles))
			out.push({
				index: n.start,
				control: "<button> with no class",
				use: "Button (IconButton for an icon, CopyButton to copy), or give it a class and draw it",
			});
		if (n.type === "RegularElement" && (n.name === "select" || n.name === "input")) {
			// A plain `type="number"` is `[Text]`; `type={kind}` is an ExpressionTag and cannot be read.
			const attr = n.attributes?.find(
				(a) => a.type === "Attribute" && a.name?.toLowerCase() === "type"
			);
			const value = Array.isArray(attr?.value) ? (attr.value as TemplateNode[]) : [];
			const type =
				value.length === 1 && value[0]?.type === "Text"
					? value[0].data?.trim().toLowerCase()
					: undefined;
			const key = n.name === "select" ? "select" : type;
			const use = key === undefined ? undefined : NATIVE_CONTROLS[key];
			if (use)
				out.push({
					index: n.start,
					control: n.name === "select" ? "<select>" : `<input type="${type}">`,
					use,
				});
		}
		for (const key of Object.keys(n)) {
			if (key === "parent" || key === "expression" || key === "attributes") continue;
			const v = n[key];
			if (v && typeof v === "object") walk(v);
		}
	};
	walk(svelteParser.parse(src).fragment);
	return out;
}
