import { describe, expect, it } from "bun:test";
import { flushSync } from "svelte";
import {
	checkA11y,
	click,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import FileUpload from "./FileUpload.svelte";
import type { UploadContext } from "./upload-queue.svelte.ts";

const png = (name: string) => new File(["x"], name, { type: "image/png" });
function pick(container: HTMLElement, files: File[]) {
	const input = container.querySelector("input[type=file]:not([capture])") as HTMLInputElement;
	Object.defineProperty(input, "files", { value: files, configurable: true });
	input.dispatchEvent(new Event("change", { bubbles: true }));
	flushSync();
}

/** An upload the test settles by hand, per file name. */
function server() {
	const calls = new Map<
		string,
		{ ok: () => void; fail: (m: string) => void; context: UploadContext }
	>();
	const upload = (file: File, context: UploadContext) =>
		new Promise<string>((resolve, reject) =>
			calls.set(file.name, {
				ok: () => resolve(`/f/${file.name}`),
				fail: (m) => reject(new Error(m)),
				context,
			})
		);
	return { calls, upload };
}

const links = (c: HTMLElement) => [...c.querySelectorAll("a")].map((a) => a.textContent);

describe("FileUpload upload (#2494)", () => {
	it("keeps every result, in the order picked, with three at a time", async () => {
		const { calls, upload } = server();
		const screen = render(FileUpload, { upload, multiple: true, label: "Attachments" } as never);
		pick(screen.container, ["a.png", "b.png", "c.png", "d.png"].map(png));
		expect([...calls.keys()]).toEqual(["a.png", "b.png", "c.png"]);
		calls.get("c.png")!.ok();
		await until(() => calls.has("d.png"));
		expect(links(screen.container)).toEqual([]);
		calls.get("a.png")!.ok();
		calls.get("b.png")!.ok();
		calls.get("d.png")!.ok();
		await until(() => links(screen.container).length === 4);
		expect(links(screen.container)).toEqual(["a.png", "b.png", "c.png", "d.png"]);
	});

	it("shows progress, keeps a failed file with retry, and remove aborts", async () => {
		const { calls, upload } = server();
		const screen = render(FileUpload, { upload, multiple: true, label: "Attachments" } as never);
		pick(screen.container, [png("a.png"), png("b.png")]);
		calls.get("a.png")!.context.onprogress(0.4);
		flushSync();
		expect(screen.container.textContent).toContain("40%");
		calls.get("a.png")!.fail("No space left");
		await until(() => screen.queryByRole("button", { name: "Retry a.png" }));
		expect(screen.container.textContent).toContain("No space left");
		await click(screen.getByRole("button", { name: "Remove b.png" }));
		expect(calls.get("b.png")!.context.signal.aborted).toBe(true);
		await click(screen.getByRole("button", { name: "Retry a.png" }));
		calls.get("a.png")!.ok();
		await until(() => links(screen.container).length === 1);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a single upload replaces its file", async () => {
		const screen = render(FileUpload, {
			upload: async (f: File) => `/f/${f.name}`,
			label: "Cover",
		} as never);
		pick(screen.container, [png("a.png")]);
		await until(() => links(screen.container).length === 1);
		pick(screen.container, [png("b.png")]);
		await until(() => links(screen.container)[0] === "b.png");
		expect(links(screen.container)).toEqual(["b.png"]);
	});

	it("an async validate refuses a file before it is uploaded", async () => {
		const { calls, upload } = server();
		const screen = render(FileUpload, {
			upload,
			multiple: true,
			label: "Video",
			validate: async (f: File) => (f.name === "long.png" ? "The video is over 30 s" : null),
		} as never);
		pick(screen.container, [png("long.png"), png("ok.png")]);
		await until(() => calls.has("ok.png"));
		expect(calls.has("long.png")).toBe(false);
		expect(screen.container.textContent).toContain("The video is over 30 s");
	});

	it("takes a paste anywhere with paste, and offers the camera with capture", async () => {
		const { calls, upload } = server();
		const screen = render(FileUpload, {
			upload,
			paste: true,
			capture: true,
			label: "Photo",
		} as never);
		expect(screen.getByRole("button", { name: "Take photo" })).toBeTruthy();
		const event = new Event("paste", { bubbles: true, cancelable: true });
		Object.defineProperty(event, "clipboardData", { value: { files: [png("shot.png")] } });
		document.body.dispatchEvent(event);
		flushSync();
		expect(calls.has("shot.png")).toBe(true);
	});

	it("lists the same result twice", async () => {
		const screen = render(FileUpload, {
			upload: async () => "/f/same.png",
			multiple: true,
			label: "Attachments",
		} as never);
		pick(screen.container, [png("a.png"), png("b.png")]);
		await until(() => links(screen.container).length === 2);
		expect(links(screen.container)).toEqual(["same.png", "same.png"]);
	});

	it("waits for a pending validate, and uploads nothing once it is gone", async () => {
		const { calls, upload } = server();
		let done!: () => void;
		const screen = render(FileUpload, {
			upload,
			label: "Video",
			validate: () => new Promise<null>((ok) => (done = () => ok(null))),
		} as never);
		pick(screen.container, [png("a.png")]);
		expect(screen.container.querySelector("[data-ca-dirty]")).not.toBeNull();
		screen.unmount();
		done();
		await new Promise((r) => setTimeout(r, 0));
		expect(calls.size).toBe(0);
	});

	it("refuses only the file whose validate throws, and says so", async () => {
		const { calls, upload } = server();
		const screen = render(FileUpload, {
			upload,
			multiple: true,
			label: "Video",
			validate: async (f: File) => {
				if (f.name === "bad.png") throw new Error("unreadable");
				return null;
			},
		} as never);
		pick(screen.container, [png("bad.png"), png("ok.png")]);
		await until(() => calls.has("ok.png"));
		expect(calls.has("bad.png")).toBe(false);
		expect(screen.container.textContent).toContain("bad.png could not be checked");
	});

	it("leaves a text paste in another field alone", () => {
		const { calls, upload } = server();
		render(FileUpload, { upload, paste: true, label: "Photo" } as never);
		const field = document.body.appendChild(document.createElement("textarea"));
		const event = new Event("paste", { bubbles: true, cancelable: true });
		Object.defineProperty(event, "clipboardData", {
			value: { files: [png("cells.png")], types: ["text/plain", "Files"] },
		});
		field.dispatchEvent(event);
		flushSync();
		expect(event.defaultPrevented).toBe(false);
		expect(calls.size).toBe(0);
		field.remove();
	});
});
