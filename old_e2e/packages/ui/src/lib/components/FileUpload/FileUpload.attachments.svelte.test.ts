import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { VIEWPORTS } from "../../../../tests/viewports";
import FileUpload from "./FileUpload.svelte";
import Tray from "./FileUploadTray.test.svelte";

const MIB = 1024 * 1024;
/** A file of a type and size without allocating its bytes. */
function make(name: string, type: string, size = 10) {
	const f = new File([new Uint8Array(8)], name, { type });
	Object.defineProperty(f, "size", { value: size });
	return f;
}
const png = (name: string) => make(name, "image/png");

function choose(container: HTMLElement, ...files: File[]) {
	const input = container.querySelector<HTMLInputElement>('input[type="file"]') as HTMLInputElement;
	const dt = new DataTransfer();
	for (const f of files) dt.items.add(f);
	input.files = dt.files;
	input.dispatchEvent(new Event("change", { bubbles: true }));
}
const transfer = (...files: File[]) => {
	const dt = new DataTransfer();
	for (const f of files) dt.items.add(f);
	return dt;
};

afterEach(async () => {
	await page.viewport(...VIEWPORTS.desktop);
});

describe("FileUpload limits #1159", () => {
	it("refuses the fifth of five with count 4 and reports it", async () => {
		const onreject = vi.fn();
		const onchange = vi.fn();
		const screen = await render(FileUpload, {
			multiple: true,
			tray: true,
			limits: { count: 4 },
			onreject,
			onchange,
		});
		choose(screen.container, ...[1, 2, 3, 4, 5].map((n) => png(`p${n}.png`)));
		await expect.element(screen.getByText("p5.png: not added, the limit is 4 files")).toBeVisible();
		expect(onchange.mock.lastCall?.[0].map((f: File) => f.name)).toEqual([
			"p1.png",
			"p2.png",
			"p3.png",
			"p4.png",
		]);
		expect(onreject).toHaveBeenCalledOnce();
		expect(onreject.mock.calls[0][0][0]).toMatchObject({ reason: "count" });
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("with 3 in flight and count 4, the fourth is taken and the fifth refused", async () => {
		const onchange = vi.fn();
		const screen = await render(FileUpload, {
			multiple: true,
			list: false,
			limits: { count: 4 },
			inFlight: 3,
			onchange,
		});
		choose(screen.container, png("a.png"), png("b.png"));
		expect(onchange.mock.lastCall?.[0].map((f: File) => f.name)).toEqual(["a.png"]);
		await expect.element(screen.getByText("b.png: not added, the limit is 4 files")).toBeVisible();
	});

	it("an 11 MiB image is refused on its row and a 19 MiB PDF is taken", async () => {
		const screen = await render(FileUpload, {
			multiple: true,
			tray: true,
			limits: { bytesByMime: { "image/*": 10 * MIB, "application/pdf": 20 * MIB } },
		});
		choose(
			screen.container,
			make("big.jpg", "image/jpeg", 11 * MIB),
			make("doc.pdf", "application/pdf", 19 * MIB)
		);
		await expect.element(screen.getByText("big.jpg: larger than 10.0 MB")).toBeVisible();
		await expect.element(screen.getByRole("button", { name: "Remove doc.pdf" })).toBeVisible();
		await expect.element(screen.getByRole("button", { name: "Dismiss big.jpg" })).toBeVisible();
		await screen.getByRole("button", { name: "Dismiss big.jpg" }).click();
		await expect.element(screen.getByText("big.jpg: larger than 10.0 MB")).not.toBeInTheDocument();
	});

	it("a dropped .exe never reaches onchange when accept does not list it", async () => {
		const onchange = vi.fn();
		const onreject = vi.fn();
		const screen = await render(FileUpload, {
			multiple: true,
			accept: "image/*,.pdf",
			onchange,
			onreject,
		});
		const zone = screen.getByRole("button", { name: /Drop files/ }).element();
		zone.dispatchEvent(
			new DragEvent("drop", {
				dataTransfer: transfer(make("run.exe", "application/x-msdownload"), png("ok.png")),
				bubbles: true,
				cancelable: true,
			})
		);
		await expect.element(screen.getByText("run.exe: this file type is not accepted")).toBeVisible();
		expect(onchange.mock.lastCall?.[0].map((f: File) => f.name)).toEqual(["ok.png"]);
		expect(onreject.mock.calls[0][0][0]).toMatchObject({ reason: "type" });
	});
});

describe("FileUpload paste #1159", () => {
	it("pasting an image while the zone has focus adds a row to the tray", async () => {
		const screen = await render(FileUpload, { multiple: true, tray: true });
		const zone = screen.getByRole("button", { name: /Drop files/ }).element() as HTMLElement;
		zone.focus();
		const event = new ClipboardEvent("paste", {
			clipboardData: transfer(png("screenshot.png")),
			bubbles: true,
			cancelable: true,
		});
		zone.dispatchEvent(event);
		expect(event.defaultPrevented).toBe(true);
		await expect.element(screen.getByText("screenshot.png")).toBeVisible();
		await expect
			.element(screen.getByRole("button", { name: "Remove screenshot.png" }))
			.toBeVisible();
	});

	it("a text paste is left alone", async () => {
		const screen = await render(FileUpload, { multiple: true, tray: true });
		const zone = screen.getByRole("button", { name: /Drop files/ }).element() as HTMLElement;
		const dt = new DataTransfer();
		dt.setData("text/plain", "hello");
		const event = new ClipboardEvent("paste", {
			clipboardData: dt,
			bubbles: true,
			cancelable: true,
		});
		zone.dispatchEvent(event);
		expect(event.defaultPrevented).toBe(false);
	});

	it("a disabled upload ignores drops and pastes", async () => {
		const onchange = vi.fn();
		const screen = await render(FileUpload, { multiple: true, disabled: true, onchange });
		const zone = screen.getByRole("button", { name: /Drop files/ }).element() as HTMLElement;
		zone.dispatchEvent(
			new ClipboardEvent("paste", {
				clipboardData: transfer(png("a.png")),
				bubbles: true,
				cancelable: true,
			})
		);
		zone.dispatchEvent(
			new DragEvent("drop", {
				dataTransfer: transfer(png("b.png")),
				bubbles: true,
				cancelable: true,
			})
		);
		expect(onchange).not.toHaveBeenCalled();
	});
});

describe("FileUpload tray #1159", () => {
	it("shows the preview, progress, done and error of each file from status", async () => {
		const screen = await render(Tray, {
			statuses: {
				"a.png": { state: "uploading", progress: 0.4 },
				"b.pdf": { state: "done" },
				"c.pdf": { state: "error", error: "Server said no" },
			},
		});
		choose(
			screen.container,
			png("a.png"),
			make("b.pdf", "application/pdf"),
			make("c.pdf", "application/pdf")
		);
		await expect
			.element(screen.getByRole("progressbar", { name: "Upload of a.png" }))
			.toHaveAttribute("value", "0.4");
		await expect.element(screen.getByText("Uploaded")).toBeVisible();
		await expect.element(screen.getByRole("alert")).toHaveTextContent("Server said no");
		expect(screen.container.querySelectorAll("img.ca-file-upload__preview")).toHaveLength(1);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a tray snippet draws the rows itself", async () => {
		const { createRawSnippet } = await import("svelte");
		const tray = createRawSnippet((items: () => { file: File }[]) => ({
			render: () =>
				`<p data-testid="mine">${items()
					.map((i) => i.file.name)
					.join("+")}</p>`,
		}));
		const screen = await render(FileUpload, { multiple: true, tray });
		choose(screen.container, png("x.png"), png("y.png"));
		await expect.element(screen.getByTestId("mine")).toHaveTextContent("x.png+y.png");
	});
});

describe.each<[string, readonly [number, number]]>([
	["390x844", VIEWPORTS.mobile],
	["1280x800", [1280, 800]],
])("FileUpload altRequired at %s #1159", (_name, size) => {
	it("an image without a description blocks Send until it has one", async () => {
		await page.viewport(...size);
		const screen = await render(Tray, { altRequired: true });
		choose(screen.container, png("cat.png"), make("doc.pdf", "application/pdf"));
		const send = screen.getByRole("button", { name: "Send" });
		await expect.element(send).toHaveAttribute("aria-disabled", "true");
		const alt = screen.getByRole("textbox", { name: "Description of cat.png" });
		await expect.element(alt).toHaveAttribute("aria-invalid", "true");
		await expect.element(screen.getByText("Describe every image to continue")).toBeVisible();
		// A PDF needs no description.
		expect(screen.container.querySelectorAll(".ca-file-upload__alt")).toHaveLength(1);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await alt.fill("A cat on a sofa");
		await expect.element(send).not.toHaveAttribute("aria-disabled", "true");
		await expect.element(alt).not.toHaveAttribute("aria-invalid");
		await expect
			.element(screen.getByText("Describe every image to continue"))
			.not.toBeInTheDocument();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
