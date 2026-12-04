import { describe, expect, it } from "vitest";

/**
 * #1535: a content-height panel (bottom Drawer, Sheet) sizes its body from its content, not from a `flex: 1` base of 0
 * (Safari on iOS 26 collapsed the body to its padding). Playwright's WebKit does not reproduce it: the content-sized
 * base is the contract, the geometry is what it must keep. `open(rows)` opens the panel with that many content rows.
 */
export function bodySizedByContent(
	title: string,
	panelClass: "ca-drawer" | "ca-sheet",
	open: (rows: number) => Promise<void>
) {
	describe(title, () => {
		const measure = async (rows: number) => {
			await open(rows);
			const panel = document.querySelector(`.${panelClass}`) as HTMLElement;
			const body = document.querySelector(`.${panelClass}__body`) as HTMLElement;
			expect(getComputedStyle(body).flexBasis).toBe("auto");
			expect(body.clientHeight).toBeGreaterThan(0);
			return { panel, body };
		};

		it("short content: the body shows all of it", async () => {
			const { body } = await measure(0);
			expect(body.scrollHeight).toBe(body.clientHeight);
		});

		it("tall content: the panel stops at max-height and the body scrolls", async () => {
			const { panel, body } = await measure(80);
			const max = Number.parseFloat(getComputedStyle(panel).maxHeight);
			expect(panel.getBoundingClientRect().height).toBeLessThanOrEqual(max);
			expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
		});
	});
}
