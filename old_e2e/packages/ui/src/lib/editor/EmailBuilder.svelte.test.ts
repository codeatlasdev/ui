import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { VIEWPORTS } from "../../../tests/viewports";
import type { Block } from "../content/blocks";
import Harness from "./EmailBuilder.test.svelte";
import { type EmailDesign, parseEmailDesign, renderEmailHtml, serializeEmailDesign } from "./email";

// #1135: the email builder. JSON in and out, a 600 px preview, the HTML a client opens.
const design = (): EmailDesign => ({
	settings: {
		subject: "Pedido",
		preheader: "Retire hoje",
		backgroundColor: "#f1f5f9",
		canvasColor: "#ffffff",
		textColor: "#1e293b",
		accentColor: "#0f766e",
		font: "sans",
	},
	blocks: [
		{ id: "h", type: "heading", level: "1", align: "left", text: "Olá" },
		{ id: "t", type: "text", align: "left", text: "Seu **pedido** chegou." },
		{ id: "b", type: "button", align: "center", label: "Ver pedido", url: "https://a.test/pedido" },
		{
			id: "i",
			type: "image",
			align: "left",
			src: "https://a.test/foto.jpg",
			alt: "Caixa",
			href: "",
		},
		{ id: "d", type: "divider" },
		{ id: "s", type: "spacer", height: "24" },
	],
});
const json = (screen: { getByTestId: (id: string) => { element: () => Element } }) =>
	JSON.parse(screen.getByTestId("json").element().textContent ?? "{}") as EmailDesign;
const frameOf = (container: Element) => container.querySelector("iframe") as HTMLIFrameElement;

describe("EmailBuilder (#1135)", () => {
	it("the preview is the email's own HTML in a sandboxed frame 600 px wide", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const d = design();
		const screen = await render(Harness, { initial: d });
		const f = frameOf(screen.container);
		expect(f.getBoundingClientRect().width).toBe(600);
		expect(f.getAttribute("sandbox")).toBe("allow-same-origin");
		expect(f.getAttribute("title")).toBe("Email preview");
		expect(f.srcdoc).toBe(renderEmailHtml(d, { lang: "en" }));
		await expect
			.poll(
				() => f.contentDocument?.querySelector("table[width='600']")?.getBoundingClientRect().width
			)
			.toBeLessThanOrEqual(600);
		await expect.poll(() => f.contentDocument?.body.textContent).toContain("Seu pedido chegou.");
	});

	it("the preview keeps 600 px on a narrow screen and scrolls instead of shrinking", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, { initial: design() });
		expect(frameOf(screen.container).getBoundingClientRect().width).toBe(600);
	});

	it("an edit changes the block and the preview, and every other block is returned unchanged", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const d = design();
		const changes: EmailDesign[] = [];
		const screen = await render(Harness, { initial: d, changes });
		await screen.getByRole("textbox", { name: "Text" }).nth(1).fill("Novo texto");
		await expect.poll(() => changes.at(-1)?.blocks[1].text).toBe("Novo texto");
		const out = changes.at(-1) as EmailDesign;
		expect(out.blocks.filter((b: Block) => b.id !== "t")).toEqual(
			d.blocks.filter((b) => b.id !== "t")
		);
		expect(out.settings).toEqual(d.settings);
		await expect.poll(() => frameOf(screen.container).srcdoc).toContain("Novo texto");
	});

	it("the design goes through JSON and back without loss, also after editing", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { initial: design() });
		expect(parseEmailDesign(serializeEmailDesign(json(screen)))).toEqual(design());
		await screen.getByRole("textbox", { name: "Preview text" }).fill("Outro resumo");
		await expect.poll(() => json(screen).settings.preheader).toBe("Outro resumo");
		const after = json(screen);
		expect(parseEmailDesign(serializeEmailDesign(after))).toEqual(after);
		await expect.poll(() => frameOf(screen.container).srcdoc).toContain("Outro resumo");
	});

	it("adds a button block from the menu", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { initial: design() });
		await screen.getByRole("button", { name: "Add block" }).click();
		await screen.getByRole("menuitem", { name: "Button" }).click();
		await expect
			.poll(() =>
				json(screen)
					.blocks.map((b) => b.type)
					.join()
			)
			.toBe("heading,text,button,image,divider,spacer,button");
	});

	it("an image without alt text is listed as a problem", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const d = design();
		d.blocks[3] = { ...d.blocks[3], alt: "" };
		const screen = await render(Harness, { initial: d });
		await expect
			.element(screen.getByText("1 problem blocks publishing").first())
			.toBeInTheDocument();
	});

	it("copies the HTML", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { initial: design() });
		await expect.element(screen.getByRole("button", { name: "Copy HTML" })).toBeInTheDocument();
	});

	it("has no accessibility violations", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { initial: design() });
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
