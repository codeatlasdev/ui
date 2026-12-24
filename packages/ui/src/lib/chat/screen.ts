// What is on screen, in words, for the agent. Opt-in. Never reads inputs, `[data-private]` or the chat.
import type { Context } from "./types.js";

const SKIP =
	"[data-private], .ca-agent-chat, .ca-agent-window, .ca-agent-launcher, input, textarea";
const MAX = 1500;

/** E-mails and long numbers (cards, documents, phones) never leave the page. */
export const mask = (text: string) =>
	text
		.replace(/(?<![^\s@])[^\s@]+@[^\s@]+\.[^\s@]+/g, "[email]")
		.replace(/\d(?:[ .\-/()]{0,2}\d){5,}/g, "[number]");

const textsOf = (selector: string, root: ParentNode) =>
	[...root.querySelectorAll<HTMLElement>(selector)]
		.filter((el) => !el.closest(SKIP) && !el.querySelector(SKIP) && !el.closest("[hidden]"))
		.map((el) => el.textContent?.replace(/\s+/g, " ").trim() ?? "")
		.filter(Boolean);

export function screenSummary(root: ParentNode = document): string {
	const lines = [
		...textsOf("h1, h2, h3", root).map((t) => `Heading: ${t}`),
		...textsOf('[role="tab"][aria-selected="true"], [aria-current="page"]', root).map(
			(t) => `Selected: ${t}`
		),
		...textsOf(".ca-kpi, [data-figure]", root).map((t) => `Figure: ${t}`),
		...[...root.querySelectorAll("table")]
			.filter((table) => !table.closest(SKIP))
			.map((table) => {
				const heads = textsOf("th", table).join(", ");
				return `Table (${table.querySelectorAll("tbody tr").length} rows): ${heads}`;
			}),
		...textsOf("dialog[open] h2", root).map((t) => `Open dialog: ${t}`),
	];
	return mask([...new Set(lines)].join("\n")).slice(0, MAX);
}

export function screenContext(screen: boolean | (() => string) | undefined): Context[] {
	if (!screen || typeof document === "undefined") return [];
	const value = screen === true ? screenSummary() : screen().slice(0, MAX);
	return value ? [{ description: "Screen", value }] : [];
}
