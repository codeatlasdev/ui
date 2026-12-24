// Validation of one field value.

import { markdownHref } from "../markdown/safe.js";
import type { BlockIssue, Field } from "./block-types.js";

/** An address that starts with a `{{variable}}` and cannot become a scheme: the app fills it before it is used. */
export const isVariableUrl = (v: string) => /^\{\{\s*[\w.-]+\s*\}\}[^:]*$/.test(v);

const MAX = { text: 4000, short: 300, plain: 300, code: 20000 } as const;

const str = (v: unknown) => (typeof v === "string" ? v : "");
const isAbsolute = (v: string) => {
	if (isVariableUrl(v)) return true;
	try {
		return /^https?:$/.test(new URL(v).protocol);
	} catch {
		return false;
	}
};

type Report = (
	path: string,
	code: BlockIssue["code"],
	limit?: { max?: number; min?: number }
) => void;

export function check(
	field: Field,
	value: unknown,
	path: string,
	report: Report,
	children: (blocks: unknown) => void
): void {
	switch (field.kind) {
		case "text":
		case "short":
		case "plain":
		case "code": {
			const v = str(value);
			if (field.required && !v.trim()) report(path, "required");
			else if (v.length > (field.max ?? MAX[field.kind]))
				report(path, "too-long", { max: field.max ?? MAX[field.kind] });
			return;
		}
		case "url": {
			const v = str(value).trim();
			if (!v) {
				if (field.required) report(path, "required");
			} else if (field.absolute ? !isAbsolute(v) : markdownHref(v) === undefined) {
				report(path, "invalid-url");
			}
			return;
		}
		case "color":
			if (field.optional && !str(value)) return;
			if (!/^#[0-9a-f]{6}$/i.test(str(value))) report(path, "invalid-color");
			return;
		case "number": {
			const v = String(value ?? "");
			if (v && !(/^\d+$/.test(v) && Number(v) >= field.min && Number(v) <= field.max))
				report(path, "invalid-option");
			return;
		}
		case "enum":
			if (typeof value !== "string" || !field.options.includes(value))
				report(path, "invalid-option");
			return;
		case "bool":
			return;
		case "image": {
			const v = str(value).trim();
			if (!v) {
				if (field.required) report(path, "required");
			} else if (markdownHref(v) === undefined) report(path, "invalid-url");
			return;
		}
		case "select":
			if (value === undefined || value === "") {
				if (field.required) report(path, "required");
			} else if (!field.options.some((o) => o.value === value)) report(path, "invalid-option");
			return;
		case "object":
			for (const [name, f] of Object.entries(field.fields))
				check(f, (value as Record<string, unknown>)?.[name], `${path}.${name}`, report, children);
			return;
		case "blocks":
			children(value);
			return;
		case "strings": {
			const items = Array.isArray(value) ? value : [];
			if (field.min !== undefined && items.length < field.min)
				report(path, "too-few", { min: field.min });
			if (field.max !== undefined && items.length > field.max)
				report(path, "too-many", { max: field.max });
			items.forEach((it, i) => {
				check({ kind: "short", required: true }, it, `${path}.${i}`, report, children);
			});
			return;
		}
		case "grid": {
			const rows = Array.isArray(value) ? value : [];
			rows.forEach((row, r) => {
				(Array.isArray(row) ? row : []).forEach((cell, c) => {
					check({ kind: "short" }, cell, `${path}.${r}.${c}`, report, children);
				});
			});
			return;
		}
		case "list": {
			const items = Array.isArray(value) ? value : [];
			if (field.min !== undefined && items.length < field.min)
				report(path, "too-few", { min: field.min });
			if (field.max !== undefined && items.length > field.max)
				report(path, "too-many", { max: field.max });
			items.forEach((it, i) => {
				for (const [name, f] of Object.entries(field.item))
					check(
						f,
						(it as Record<string, unknown>)?.[name],
						`${path}.${i}.${name}`,
						report,
						children
					);
			});
		}
	}
}
