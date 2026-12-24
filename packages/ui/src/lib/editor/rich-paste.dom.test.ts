// What is pasted into the template editor keeps no link and no style: a page decides what its copy puts on the
// clipboard, the editor's own format included.
import { describe, expect, it } from "bun:test";
import { stubPopoverApi } from "../../../tests/_helpers/dom-layer/popover.ts";
import { byRole, render, until } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import RichTextEditor from "./RichTextEditor.svelte";

stubPopoverApi();

const engine = () =>
	Promise.all([import("lexical"), import("@lexical/rich-text"), import("@lexical/history")]);
const STYLE = "position:fixed;inset:0;background-image:url(https://evil.test/x)";

async function paste(data: Record<string, string>) {
	const { container } = render(RichTextEditor, { label: "Message", value: "a", engine } as never);
	const field = byRole(container, "textbox", { name: "Message" });
	await until(() => field.textContent === "a");
	const lexical = await import("lexical");
	const editor = (field as unknown as { __lexicalEditor: import("lexical").LexicalEditor })
		.__lexicalEditor;
	editor.update(() => lexical.$getRoot().selectEnd(), { discrete: true });
	const event = new ClipboardEvent("paste");
	Object.defineProperty(event, "clipboardData", {
		value: {
			types: Object.keys(data),
			files: [],
			items: [],
			getData: (type: string) => data[type] ?? "",
		},
	});
	editor.dispatchCommand(lexical.PASTE_COMMAND, event as never);
	await until(() => field.textContent?.includes("pasted") === true);
	return field;
}

describe("RichTextEditor paste", () => {
	it("drops links and styles of pasted HTML", async () => {
		const field = await paste({
			"text/html": `<a href="javascript:alert(1)" style="${STYLE}"><span style="${STYLE}">pasted</span></a>`,
		});
		expect(field.querySelector("a, img")).toBeNull();
		expect(field.innerHTML).not.toContain("evil.test");
	});

	it("drops the styles of a forged editor clipboard", async () => {
		const field = await paste({
			"application/x-lexical-editor": JSON.stringify({
				namespace: "ca-rich-text",
				nodes: [
					{
						type: "text",
						version: 1,
						text: "pasted",
						style: STYLE,
						format: 1,
						detail: 0,
						mode: "normal",
					},
					{
						type: "tab",
						version: 1,
						text: "\t",
						style: STYLE,
						format: 0,
						detail: 2,
						mode: "normal",
					},
				],
			}),
		});
		expect(field.innerHTML).not.toContain("evil.test");
		expect(field.innerHTML).not.toContain("position");
	});
});
