import { describe, expect, it } from "bun:test";
import type { AuditBrowserPage } from "../../src/cli/audit/browser.ts";
import { tapCheck } from "../../src/cli/audit/tap.ts";

// #2658: the audit runs on the app's dev server, with its data. While it presses controls nothing it causes is written.

type Handler = Parameters<AuditBrowserPage["route"]>[1];

/** A page whose controls, once pressed, send the requests of `sent`; what happened to each is kept. */
function pageSending(
	sent: { method: string; url: string; navigates?: boolean }[],
	labels: string[]
) {
	const main = {};
	const fate: string[] = [];
	let handler: Handler | undefined;
	let unrouted = false;
	const send = async () => {
		for (const r of sent)
			await handler?.({
				request: () => ({
					method: () => r.method,
					url: () => r.url,
					isNavigationRequest: () => !!r.navigates,
					frame: () => main,
				}),
				fulfill: async ({ status }: { status: number }) => void fate.push(`${r.method} ${status}`),
				abort: async () => void fate.push(`${r.method} aborted`),
				continue: async () => void fate.push(`${r.method} sent`),
			} as never);
	};
	const page = {
		mainFrame: () => main,
		route: async (_: string, h: Handler) => void (handler = h),
		unroute: async () => void (unrouted = true),
		keyboard: { press: send },
		evaluate: async (fn: { name: string }) => {
			if (fn.name === "markInPage")
				return labels.map((label, i) => ({ i, x: 0, y: 0, selector: "button", label }));
			if (fn.name === "focusInPage") return "http://x.test/";
			if (fn.name === "afterInPage") return { body: false, gone: false, routed: false };
			return [];
		},
	} as unknown as AuditBrowserPage;
	return { page, fate, unrouted: () => unrouted };
}

describe("the tap check writes nothing (#2658)", () => {
	it("stops every request that is not a read, and says which", async () => {
		const p = pageSending(
			[
				{ method: "POST", url: "http://x.test/api/archive?id=1" },
				{ method: "DELETE", url: "http://x.test/api/projects/1" },
				{ method: "GET", url: "http://x.test/api/projects" },
				{ method: "HEAD", url: "http://x.test/api/projects" },
			],
			["Archive"]
		);
		const notes: string[] = [];
		await tapCheck(p.page, notes);
		expect(p.fate).toEqual(["POST aborted", "DELETE aborted", "GET sent", "HEAD sent"]);
		expect(notes.join("\n")).toContain("POST /api/archive");
		expect(notes.join("\n")).toContain("DELETE /api/projects/1");
		expect(p.unrouted()).toBe(true);
	});

	it("still answers a navigation of the page with nothing, whatever its method", async () => {
		const p = pageSending(
			[
				{ method: "GET", url: "http://x.test/orders", navigates: true },
				{ method: "POST", url: "http://x.test/logout", navigates: true },
			],
			["Orders"]
		);
		await tapCheck(p.page, []);
		expect(p.fate).toEqual(["GET 204", "POST 204"]);
	});

	it("lists the controls it pressed", async () => {
		const notes: string[] = [];
		await tapCheck(pageSending([], ["Archive", "Star"]).page, notes);
		expect(notes).toEqual(['the tap check pressed 2 controls: "Archive", "Star"']);
	});
});
