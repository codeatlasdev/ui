import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { fullDoc } from "../../../tests/content-fixtures";
import { VIEWPORTS } from "../../../tests/viewports";
import Harness from "./BlockEditor.test.svelte";
import type { Block } from "./blocks";
import { BlockConflictError, createBlockDraft } from "./draft";

// #1189: the sortable block editor.
const p = (id: string, text: string): Block => ({ id, type: "paragraph", text });
const ids = (screen: { getByTestId: (id: string) => { element: () => Element } }) =>
	JSON.parse(screen.getByTestId("json").element().textContent ?? "[]") as string[];
const live = () =>
	[...document.querySelectorAll("[data-ca-announcer]")].map((e) => e.textContent).join("|");
const memory = () => {
	const m = new Map<string, string>();
	return {
		getItem: (k: string) => m.get(k) ?? null,
		setItem: (k: string, v: string) => void m.set(k, v),
		removeItem: (k: string) => void m.delete(k),
		m,
	};
};
const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

describe("BlockEditor (#1189)", () => {
	it("adds a block of a chosen type from the menu and announces it", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const changes: Block[][] = [];
		const screen = await render(Harness, { initial: [p("a", "um")], changes });
		await screen.getByRole("button", { name: "Add block" }).click();
		await screen.getByRole("menuitem", { name: "Image" }).click();
		await expect
			.poll(() =>
				changes
					.at(-1)
					?.map((b) => b.type)
					.join()
			)
			.toBe("paragraph,image");
		await expect.poll(live).toContain("Image added");
	});

	it("Alt+ArrowDown in a field moves the block, announces the position and keeps the focus", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, {
			initial: [p("a", "um"), p("b", "dois"), p("c", "três")],
		});
		const first = screen.getByRole("textbox", { name: "Text" }).first();
		await first.click();
		await first.element().dispatchEvent(
			new KeyboardEvent("keydown", {
				key: "ArrowDown",
				altKey: true,
				bubbles: true,
				cancelable: true,
			})
		);
		await expect.poll(() => ids(screen).join()).toBe("b,a,c");
		await expect.poll(live).toContain("Paragraph moved to position 2 of 3.");
		await frame();
		expect((document.activeElement as HTMLTextAreaElement).value).toBe("um");
	});

	it("Alt+ArrowUp on the first block changes nothing", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { initial: [p("a", "um"), p("b", "dois")] });
		const first = screen.getByRole("textbox", { name: "Text" }).first();
		await first.click();
		await first.element().dispatchEvent(
			new KeyboardEvent("keydown", {
				key: "ArrowUp",
				altKey: true,
				bubbles: true,
				cancelable: true,
			})
		);
		await frame();
		expect(ids(screen).join()).toBe("a,b");
	});

	it("duplicates and removes a block from its menu", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { initial: [p("a", "um"), p("b", "dois")] });
		await screen.getByRole("button", { name: "More actions for Paragraph: um" }).click();
		await screen.getByRole("menuitem", { name: "Duplicate" }).click();
		await expect.poll(() => ids(screen).length).toBe(3);
		expect(ids(screen)[0]).toBe("a");
		await screen.getByRole("button", { name: "More actions for Paragraph: dois" }).click();
		await screen
			.getByRole("menu", { name: "More actions for Paragraph: dois" })
			.getByRole("menuitem", { name: "Remove" })
			.click();
		await expect.poll(() => ids(screen).length).toBe(2);
		await expect.poll(live).toContain("Paragraph removed.");
	});

	it("an image without alt text is listed and blocks Publish until it has one", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const published: Block[][] = [];
		const screen = await render(Harness, {
			initial: [{ id: "i", type: "image", src: "https://a.test/x.jpg", alt: "", caption: "" }],
			onpublish: (b: Block[]) => void published.push(b),
		});
		await expect
			.element(screen.getByText("1 problem blocks publishing").first())
			.toBeInTheDocument();
		await expect
			.element(screen.getByRole("button", { name: "Image (1): Alternative text is required." }))
			.toBeInTheDocument();
		await expect.element(screen.getByRole("button", { name: "Publish" })).toBeDisabled();
		await screen.getByRole("textbox", { name: "Alternative text" }).fill("Painel aberto");
		await expect.element(screen.getByRole("button", { name: "Publish" })).toBeEnabled();
		await screen.getByRole("button", { name: "Publish" }).click();
		await expect.poll(() => published.length).toBe(1);
		expect(published[0][0].alt).toBe("Painel aberto");
	});

	it("a reload with a saved draft shows the banner; Restore brings the draft back", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const draft = createBlockDraft({ scope: ["u1", "post-1"], storage: memory() });
		draft.save([p("a", "do rascunho")], 3);
		const screen = await render(Harness, { initial: [p("a", "publicado")], draft, version: 3 });
		await expect
			.element(screen.getByText(/You have unpublished changes saved on this device/))
			.toBeInTheDocument();
		await screen.getByRole("button", { name: "Restore" }).click();
		await expect.element(screen.getByRole("textbox", { name: "Text" })).toHaveValue("do rascunho");
		await expect.element(screen.getByText(/unpublished changes saved/)).not.toBeInTheDocument();
	});

	it("Discard clears the draft; an equal draft shows no banner; edits are kept as a draft", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const storage = memory();
		const draft = createBlockDraft({ scope: ["u1", "post-1"], storage });
		draft.save([p("a", "velho")]);
		const screen = await render(Harness, { initial: [p("a", "publicado")], draft });
		await screen.getByRole("button", { name: "Discard" }).click();
		expect(draft.load()).toBeUndefined();
		await screen.getByRole("textbox", { name: "Text" }).fill("novo texto");
		await expect.poll(() => draft.load()?.blocks[0].text).toBe("novo texto");

		const same = createBlockDraft({ scope: ["u9", "post-1"], storage });
		same.save([p("a", "igual")]);
		const again = await render(Harness, { initial: [p("a", "igual")], draft: same });
		await frame();
		expect(again.container.textContent).not.toContain("unpublished changes");
	});

	it("a version conflict says so, keeps what was written and keeps the draft", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const draft = createBlockDraft({ scope: ["u1", "post-2"], storage: memory() });
		const screen = await render(Harness, {
			initial: [p("a", "minha edição")],
			draft,
			version: 4,
			onpublish: () => {
				throw new BlockConflictError("stale", 8);
			},
		});
		await screen.getByRole("textbox", { name: "Text" }).fill("minha edição final");
		await screen.getByRole("button", { name: "Publish" }).click();
		await expect
			.element(screen.getByText(/Someone published version 8 while you were editing/))
			.toBeInTheDocument();
		await expect
			.element(screen.getByRole("textbox", { name: "Text" }))
			.toHaveValue("minha edição final");
		expect(draft.load()?.blocks[0].text).toBe("minha edição final");
	});

	it("the preview follows the text as it is typed", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { initial: [p("a", "antes")], preview: true });
		await screen.getByRole("textbox", { name: "Text" }).fill("**depois** disto");
		const view = screen.getByRole("region", { name: "Preview" });
		await expect.element(view).toHaveTextContent("depois disto");
		expect(view.element().querySelector("strong")?.textContent).toBe("depois");
	});

	it("a table's header and rows keep the same number of columns", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const changes: Block[][] = [];
		const screen = await render(Harness, {
			initial: [{ id: "t", type: "table", header: ["A"], rows: [["1"]] }],
			changes,
		});
		await screen.getByRole("button", { name: "Add item" }).click();
		await expect.poll(() => JSON.stringify(changes.at(-1)?.[0])).toContain('"header":["A",""]');
		expect(changes.at(-1)?.[0].rows).toEqual([["1", ""]]);
	});

	it("has no accessibility violations with the 13 types, a problem and the preview", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const doc = fullDoc().map((b) => (b.type === "image" ? { ...b, alt: "" } : b));
		const screen = await render(Harness, { initial: doc, preview: true, onpublish: () => {} });
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
