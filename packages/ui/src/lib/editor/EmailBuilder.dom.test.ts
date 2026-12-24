import { describe, expect, it } from "bun:test";
import { stubPopoverApi } from "../../../tests/_helpers/dom-layer/popover.ts";
import {
	checkA11y,
	fill,
	press,
	render,
	until,
} from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import EmailBuilder from "./EmailBuilder.svelte";
import { type EmailDesign, parseEmailDesign } from "./email.js";

stubPopoverApi();

const saved = () =>
	parseEmailDesign({
		settings: { subject: "Hi" },
		blocks: [
			{
				id: "c",
				type: "columns",
				columns: [{ blocks: [{ id: "a", type: "text", text: "Left" }] }, { blocks: [] }],
			},
			{ id: "x", type: "carousel", slides: [1] },
		],
	});

// #2544: nested blocks are edited in place and variables insert in any text field.
describe("EmailBuilder columns and variables", () => {
	it("edits a child block, keeps the unknown one and inserts a variable", async () => {
		let last: EmailDesign | undefined;
		const { container } = render(EmailBuilder, {
			design: saved(),
			label: "Template",
			variables: [{ key: "customer.name", label: "Customer" }],
			onchange: (d: EmailDesign) => (last = d),
		} as never);
		// The suggestion field loads on first use.
		const left = await until(() =>
			[...container.querySelectorAll("textarea[aria-autocomplete]")].find(
				(t) => (t as HTMLTextAreaElement).value === "Left"
			)
		);
		await fill(left as HTMLTextAreaElement, "Hello {{cus");
		await until(() => document.querySelector("[role=option]"));
		await press(left as HTMLTextAreaElement, "Enter");
		await until(() => (left as HTMLTextAreaElement).value.endsWith("}}") || null);
		const design = last as EmailDesign;
		const columns = design.blocks[0].columns as { blocks: { text: string }[] }[];
		expect(columns[0].blocks[0].text).toBe("Hello {{customer.name}}");
		expect(design.blocks[1]).toEqual({ id: "x", type: "carousel", slides: [1] });
		// The preview is a sandboxed frame axe cannot enter.
		const edit = container.querySelector(".ca-email-builder__edit") as HTMLElement;
		expect(await checkA11y(edit)).toHaveNoViolations();
	});
});
