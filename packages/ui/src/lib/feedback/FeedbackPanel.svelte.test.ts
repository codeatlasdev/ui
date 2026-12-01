import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { q } from "../../../tests/dom";
import { resetMedia, touchScreen } from "../../../tests/media";
import { settled } from "../../../tests/settled";
import { setLocale } from "../i18n/index.js";
import { createFeedbackCapture } from "./capture.js";
import type { FeedbackReport } from "./FeedbackPanel.svelte";
import Harness from "./FeedbackPanel.test.svelte";

beforeAll(() => setLocale("pt-BR"));
afterAll(() => setLocale("en"));
afterEach(async () => {
	vi.restoreAllMocks();
	await resetMedia();
});

const open = async (props = {}) => {
	const screen = await render(Harness, props);
	await screen.getByRole("button", { name: "Relatar" }).click();
	await expect.element(page.getByRole("dialog", { name: "Relatar um problema" })).toBeVisible();
	return screen;
};
const type = async (text: string) => {
	const box = page.getByRole("textbox", { name: /O que aconteceu/ });
	await box.fill(text);
};
const send = () => page.getByRole("button", { name: "Enviar relato" });

describe("FeedbackPanel report", () => {
	it("opens with the form and the screenshot preview; no axe violations", async () => {
		await open();
		await expect
			.element(page.getByRole("img", { name: "Captura de tela desta página" }))
			.toBeVisible();
		await expect.element(send()).toBeDisabled();
		await settled();
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});

	it("the screenshot leaves out the panel itself", async () => {
		const filters: ((n: Node) => boolean)[] = [];
		await open({ filters });
		await expect.poll(() => filters.length).toBe(1);
		const dialog = q(document.body, "dialog");
		expect(filters[0](dialog)).toBe(false);
		expect(filters[0](q(dialog, "textarea"))).toBe(false);
	});

	it("sends the message, a PNG, the activity and the page without its query", async () => {
		const transport = vi.fn<(r: FeedbackReport) => Promise<void>>(async () => {});
		history.replaceState(null, "", `${location.pathname}?token=s3cret`);
		await open({ transport });
		await type("O botão não salva");
		await send().click();
		await expect.element(page.getByText("Relato enviado. Obrigado.").first()).toBeVisible();
		expect(transport).toHaveBeenCalledOnce();
		const report = transport.mock.calls[0][0];
		expect(report.message).toBe("O botão não salva");
		expect(report.screenshot?.type).toBe("image/png");
		expect(Array.isArray(report.console)).toBe(true);
		expect(report.page).not.toContain("s3cret");
		history.replaceState(null, "", location.pathname);
	});

	it("leaving the screenshot and the activity out sends neither", async () => {
		const transport = vi.fn<(r: FeedbackReport) => Promise<void>>(async () => {});
		const capture = createFeedbackCapture({
			htmlToImage: async () => ({
				toCanvas: async () =>
					Object.assign(document.createElement("canvas"), { width: 10, height: 10 }),
			}),
		});
		capture.start();
		console.log("kept?");
		await open({ transport, capture });
		await type("x");
		await page.getByRole("checkbox", { name: "Incluir captura de tela" }).click();
		await page.getByRole("checkbox", { name: /Incluir atividade recente/ }).click();
		await send().click();
		await expect.poll(() => transport.mock.calls.length).toBe(1);
		const report = transport.mock.calls[0][0];
		expect(report.screenshot).toBeNull();
		expect(report.console).toEqual([]);
		expect(report.network).toEqual([]);
		capture.stop();
	});

	it("without html-to-image the report goes without a picture and without an error", async () => {
		const error = vi.spyOn(console, "error");
		const transport = vi.fn<(r: FeedbackReport) => Promise<void>>(async () => {});
		await open({ transport, capture: createFeedbackCapture() });
		await expect.element(page.getByText(/captura de tela não está disponível/)).toBeVisible();
		await type("sem imagem");
		await send().click();
		await expect.poll(() => transport.mock.calls.length).toBe(1);
		expect(transport.mock.calls[0][0].screenshot).toBeNull();
		// The browser's own ResizeObserver notice is not ours.
		expect(error.mock.calls.filter((c) => !String(c[0]).includes("ResizeObserver"))).toEqual([]);
	});

	it("a failed transport says so and can be tried again", async () => {
		let fail = true;
		const transport = vi.fn(async () => {
			if (fail) throw new Error("offline");
		});
		await open({ transport });
		await type("x");
		await send().click();
		await expect
			.poll(() => q(document.body, ".ca-alert--error").textContent)
			.toContain("Não foi possível enviar");
		await expect.element(send()).toBeEnabled();
		fail = false;
		await send().click();
		await expect.element(page.getByText("Relato enviado. Obrigado.").first()).toBeVisible();
		expect(transport).toHaveBeenCalledTimes(2);
	});

	it("with no capture it is a plain message form", async () => {
		await open({ capture: null });
		expect(document.querySelectorAll("input[type=checkbox]")).toHaveLength(0);
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});
});

const edit = async () => {
	await open();
	await page.getByRole("button", { name: "Anotar" }).click();
	const surface = page.getByRole("group", { name: "Anotar a captura" });
	await expect.element(surface).toBeVisible();
	(surface.element() as HTMLElement).focus();
	return surface;
};
/** Lets Svelte flush what a synthetic pointer event changed. */
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const shapes = () =>
	document.querySelectorAll(".ca-annot__svg rect, .ca-annot__svg path, .ca-annot__svg text").length;

describe("annotation editor by keyboard", () => {
	it("Enter, arrows, Enter draws a rectangle; no axe violations", async () => {
		await edit();
		await userEvent.keyboard("{Enter}");
		await userEvent.keyboard("{Shift>}{ArrowRight}{ArrowDown}{/Shift}");
		await userEvent.keyboard("{Enter}");
		expect(document.querySelectorAll(".ca-annot__svg rect")).toHaveLength(1);
		await settled();
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});

	it("the arrow tool draws an arrow", async () => {
		await edit();
		await page.getByRole("button", { name: "Seta" }).click();
		(page.getByRole("group", { name: "Anotar a captura" }).element() as HTMLElement).focus();
		await userEvent.keyboard("{Enter}{Shift>}{ArrowLeft}{ArrowUp}{/Shift}{Enter}");
		expect(document.querySelectorAll(".ca-annot__svg path")).toHaveLength(1);
	});

	it("the text tool takes a note from the keyboard", async () => {
		await edit();
		await page.getByRole("button", { name: "Texto" }).click();
		(page.getByRole("group", { name: "Anotar a captura" }).element() as HTMLElement).focus();
		await userEvent.keyboard("{Enter}");
		await userEvent.keyboard("Aqui");
		await userEvent.keyboard("{Enter}");
		await expect.poll(() => q(document.body, ".ca-annot__svg text").textContent).toBe("Aqui");
	});

	it("Escape drops the shape in progress, a second one leaves the editor, the panel stays", async () => {
		await edit();
		const editor = () => document.querySelector(".ca-annot");
		const panel = () => q(document.body, "dialog").getAttribute("data-state");
		await userEvent.keyboard("{Enter}{Escape}");
		expect(editor()).not.toBeNull();
		expect(panel()).toBe("open");
		await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}{Enter}");
		await userEvent.keyboard("{Escape}");
		expect(editor()).not.toBeNull();
		// The corner was cleared, so this Enter only sets one again: nothing was drawn.
		expect(shapes()).toBe(0);
		await userEvent.keyboard("{Escape}");
		await expect.element(page.getByRole("textbox", { name: /O que aconteceu/ })).toBeVisible();
		expect(editor()).toBeNull();
		expect(panel()).toBe("open");
	});

	it("Escape in the text field drops the note and stays in the editor", async () => {
		await edit();
		await page.getByRole("button", { name: "Texto" }).click();
		(page.getByRole("group", { name: "Anotar a captura" }).element() as HTMLElement).focus();
		await userEvent.keyboard("{Enter}");
		await userEvent.keyboard("rascunho");
		await userEvent.keyboard("{Escape}");
		expect(document.querySelector(".ca-annot__text")).toBeNull();
		expect(document.querySelector(".ca-annot")).not.toBeNull();
		expect(shapes()).toBe(0);
	});

	it("Undo takes the last shape off and Clear all empties", async () => {
		await edit();
		await userEvent.keyboard("{Enter}{Shift>}{ArrowRight}{/Shift}{Enter}");
		await userEvent.keyboard("{Enter}{Shift>}{ArrowDown}{/Shift}{Enter}");
		expect(shapes()).toBe(2);
		await page.getByRole("button", { name: "Desfazer" }).click();
		expect(shapes()).toBe(1);
		await page.getByRole("button", { name: "Limpar tudo" }).click();
		expect(shapes()).toBe(0);
	});

	it("Concluir burns the shapes into the picture that is sent", async () => {
		const transport = vi.fn<(r: FeedbackReport) => Promise<void>>(async () => {});
		await open({ transport });
		await page.getByRole("button", { name: "Anotar" }).click();
		(page.getByRole("group", { name: "Anotar a captura" }).element() as HTMLElement).focus();
		// Cursor starts at the centre; a rectangle from there 30% to the right and below.
		await userEvent.keyboard("{Enter}");
		for (let i = 0; i < 3; i++) await userEvent.keyboard("{Shift>}{ArrowRight}{ArrowDown}{/Shift}");
		await userEvent.keyboard("{Enter}");
		await page.getByRole("button", { name: "Concluir" }).click();
		await type("com anotação");
		await send().click();
		await expect.poll(() => transport.mock.calls.length).toBe(1);
		const shot = transport.mock.calls[0][0].screenshot as Blob;
		const bmp = await createImageBitmap(shot);
		const c = document.createElement("canvas");
		c.width = bmp.width;
		c.height = bmp.height;
		const g = c.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;
		g.drawImage(bmp, 0, 0);
		// The rectangle's top edge is at 50% of the height, from 50% to 80% of the width.
		const edge = g.getImageData(Math.round(c.width * 0.65), Math.round(c.height * 0.5), 1, 1).data;
		expect([edge[0], edge[1], edge[2]]).toEqual([0xe5, 0x32, 0x2b]);
		// Away from any shape the picture is the original grey.
		const far = g.getImageData(5, 5, 1, 1).data;
		expect(far[0]).toBe(0x80);
	});
});

describe("annotation editor by touch at 390 px", () => {
	it("a drag draws a rectangle, a tap draws nothing, and the area does not scroll", async () => {
		await touchScreen();
		await edit();
		const surface = q<HTMLElement>(document.body, ".ca-annot__surface");
		expect(getComputedStyle(surface).touchAction).toBe("none");
		const r = surface.getBoundingClientRect();
		const fire = (type: string, fx: number, fy: number) =>
			surface.dispatchEvent(
				new PointerEvent(type, {
					bubbles: true,
					pointerId: 3,
					pointerType: "touch",
					isPrimary: true,
					clientX: r.left + r.width * fx,
					clientY: r.top + r.height * fy,
				})
			);
		fire("pointerdown", 0.2, 0.2);
		fire("pointerup", 0.2, 0.2);
		await frame();
		expect(shapes()).toBe(0);
		fire("pointerdown", 0.2, 0.2);
		fire("pointermove", 0.6, 0.6);
		fire("pointerup", 0.6, 0.6);
		await expect.poll(() => document.querySelectorAll(".ca-annot__svg rect").length).toBe(1);
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
			document.documentElement.clientWidth
		);
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});

	it("the tools are touch-sized", async () => {
		await touchScreen();
		await edit();
		for (const name of ["Retângulo", "Seta", "Texto", "Concluir"]) {
			const box = page.getByRole("button", { name }).element().getBoundingClientRect();
			expect(box.height).toBeGreaterThanOrEqual(32);
		}
	});
});
