import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { q } from "../../../tests/dom";
import { setLocale } from "../i18n/index.js";
import Harness from "./ImageCrop.test.svelte";

/** A generated 3000x1500 picture: red on the left half, blue on the right. No network. */
function picture(w = 3000, h = 1500): string {
	const c = document.createElement("canvas");
	c.width = w;
	c.height = h;
	const ctx = c.getContext("2d") as CanvasRenderingContext2D;
	ctx.fillStyle = "#d22";
	ctx.fillRect(0, 0, w / 2, h);
	ctx.fillStyle = "#22d";
	ctx.fillRect(w / 2, 0, w / 2, h);
	return c.toDataURL("image/png");
}
const SRC = picture();

afterEach(() => setLocale("en"));

/**
 * Wait for `onconfirm`, which fires once the canvas has encoded the crop (3840x2160 JPEG or PNG). That takes
 * ~150 ms on an idle machine and went past `vi.waitFor`'s 1 s default in full runs on a loaded one (#1558).
 */
const ENCODE = { timeout: 10_000 };

const frame = (c: Element) => q<HTMLElement>(c, '[role="slider"]');
const focalText = (c: Element) => q(c, '[data-testid="focal"]').textContent;
const ready = (c: Element) =>
	vi.waitFor(() => {
		if (!frame(c).isConnected || q<HTMLButtonElement>(c, ".ca-crop__confirm").disabled)
			throw new Error("loading");
	});
const key = (el: Element, k: string) =>
	el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
const pointer = (el: Element | Window, type: string, x: number, y: number) =>
	el.dispatchEvent(
		new PointerEvent(type, {
			clientX: x,
			clientY: y,
			pointerId: 1,
			isPrimary: true,
			button: 0,
			bubbles: true,
		})
	);

describe("ImageCrop (#1217)", () => {
	it("is a labelled slider with the focal point as its value text", async () => {
		const screen = await render(Harness, { props: { src: SRC } });
		await ready(screen.container);
		expect(frame(screen.container).getAttribute("aria-valuetext")).toBe("Focal point 50% x, 50% y");
		expect(frame(screen.container).getAttribute("aria-label")).toBeTruthy();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("speaks pt-BR", async () => {
		setLocale("pt-BR");
		const screen = await render(Harness, { props: { src: SRC } });
		await ready(screen.container);
		expect(frame(screen.container).getAttribute("aria-valuetext")).toBe("Ponto focal 50% x, 50% y");
	});

	it("arrows move the focal point by 0.02 and update the value text", async () => {
		const screen = await render(Harness, { props: { src: SRC } });
		await ready(screen.container);
		const f = frame(screen.container);
		key(f, "ArrowRight");
		key(f, "ArrowRight");
		key(f, "ArrowDown");
		await vi.waitFor(() => expect(focalText(screen.container)).toBe("0.54,0.52"));
		expect(f.getAttribute("aria-valuetext")).toBe("Focal point 54% x, 52% y");
		key(f, "ArrowLeft");
		await vi.waitFor(() => expect(focalText(screen.container)).toBe("0.52,0.52"));
	});

	it("dragging past the edge stops at the picture", async () => {
		const screen = await render(Harness, { props: { src: SRC } });
		await ready(screen.container);
		const f = frame(screen.container);
		const r = f.getBoundingClientRect();
		pointer(f, "pointerdown", r.left + 10, r.top + 10);
		pointer(window, "pointermove", r.left + 5000, r.top + 10);
		pointer(window, "pointerup", r.left + 5000, r.top + 10);
		await vi.waitFor(() => expect(focalText(screen.container)).toBe("1.00,0.50"));
		const box = q(screen.container, ".ca-crop__stage").getBoundingClientRect();
		const after = f.getBoundingClientRect();
		expect(after.right).toBeLessThanOrEqual(box.right + 0.5);
		expect(after.left).toBeGreaterThanOrEqual(box.left - 0.5);
	});

	it("confirms a 3840x2160 JPEG with the slot ratio", async () => {
		const onconfirm = vi.fn();
		const screen = await render(Harness, { props: { src: SRC, onconfirm } });
		await ready(screen.container);
		q<HTMLButtonElement>(screen.container, ".ca-crop__confirm").click();
		await vi.waitFor(() => expect(onconfirm).toHaveBeenCalledTimes(1), ENCODE);
		const blob = onconfirm.mock.calls[0][0] as Blob;
		expect(blob.type).toBe("image/jpeg");
		const bmp = await createImageBitmap(blob);
		expect([bmp.width, bmp.height]).toEqual([3840, 2160]);
		expect(Math.abs(bmp.width / bmp.height - 16 / 9)).toBeLessThan(1e-2);
	});

	it("writes a PNG with mime image/png", async () => {
		const onconfirm = vi.fn();
		const screen = await render(Harness, { props: { src: SRC, mime: "image/png", onconfirm } });
		await ready(screen.container);
		q<HTMLButtonElement>(screen.container, ".ca-crop__confirm").click();
		await vi.waitFor(() => expect(onconfirm).toHaveBeenCalled(), ENCODE);
		expect((onconfirm.mock.calls[0][0] as Blob).type).toBe("image/png");
	});

	it("crops the part the frame covers", async () => {
		const onconfirm = vi.fn();
		const screen = await render(Harness, {
			props: { src: SRC, aspect: { w: 1, h: 1 }, mime: "image/png", onconfirm },
		});
		await ready(screen.container);
		const f = frame(screen.container);
		for (let i = 0; i < 25; i++) key(f, "ArrowRight");
		await vi.waitFor(() => expect(focalText(screen.container)).toBe("1.00,0.50"));
		q<HTMLButtonElement>(screen.container, ".ca-crop__confirm").click();
		await vi.waitFor(() => expect(onconfirm).toHaveBeenCalled(), ENCODE);
		const bmp = await createImageBitmap(onconfirm.mock.calls[0][0] as Blob);
		const c = document.createElement("canvas");
		c.width = bmp.width;
		c.height = bmp.height;
		const ctx = c.getContext("2d") as CanvasRenderingContext2D;
		ctx.drawImage(bmp, 0, 0);
		const [r, , b] = ctx.getImageData(bmp.width - 5, bmp.height / 2, 1, 1).data;
		expect(b).toBeGreaterThan(r); // the right edge of the frame is on the blue half
		const [lr, , lb] = ctx.getImageData(5, bmp.height / 2, 1, 1).data;
		expect(lb).toBeGreaterThan(lr); // 1500x1500 frame at the far right starts at x=1500: blue too
	});

	it("keeping the focal point reports it and writes no file", async () => {
		const onkeepfocal = vi.fn();
		const onconfirm = vi.fn();
		const screen = await render(Harness, { props: { src: SRC, onkeepfocal, onconfirm } });
		await ready(screen.container);
		key(frame(screen.container), "ArrowLeft");
		q<HTMLButtonElement>(screen.container, ".ca-crop__keep").click();
		await vi.waitFor(() => expect(onkeepfocal).toHaveBeenCalledTimes(1));
		expect(onkeepfocal.mock.calls[0][0].x).toBeCloseTo(0.48, 10);
		expect(onconfirm).not.toHaveBeenCalled();
	});

	it("a picture that cannot load shows an alert and disables the buttons", async () => {
		const onerror = vi.fn();
		const screen = await render(Harness, { props: { src: "data:image/png;base64,AAAA", onerror } });
		await vi.waitFor(() => expect(screen.container.querySelector('[role="alert"]')).not.toBeNull());
		expect(q<HTMLButtonElement>(screen.container, ".ca-crop__confirm").disabled).toBe(true);
		expect(onerror).toHaveBeenCalledTimes(1);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("at 390 px it sits in the bottom sheet and the frame fits 55vh", async () => {
		await page.viewport(390, 844);
		const screen = await render(Harness, { props: { src: SRC, inSheet: true } });
		const dialog = await vi.waitFor(() => {
			const d = document.querySelector("dialog[open]") as HTMLElement | null;
			if (!d) throw new Error("no sheet");
			return d;
		});
		await vi.waitFor(() =>
			expect(document.querySelector('.ca-crop [role="slider"]')).not.toBeNull()
		);
		await vi.waitFor(() =>
			expect(Math.round(dialog.getBoundingClientRect().bottom)).toBe(window.innerHeight)
		);
		const stage = q(document.body, ".ca-crop__stage").getBoundingClientRect();
		expect(stage.height).toBeLessThanOrEqual(0.55 * window.innerHeight + 1);
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
			document.documentElement.clientWidth
		);
		expect(await checkA11y(document.body)).toHaveNoViolations();
		void screen;
	});
});
