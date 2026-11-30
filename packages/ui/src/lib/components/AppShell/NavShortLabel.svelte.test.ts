import { Folder } from "@lucide/svelte";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import BottomNav from "./BottomNav.svelte";
import type { NavModule } from "./types.js";

// #1339: the bottom bar needs its own short caption per tab ("Ajustes" for "Configurações") without
// changing the label the rail and panel show, and captions must neither be cut nor run together.
const mod = (id: string, label: string, extra: Partial<NavModule> = {}): NavModule => ({
	id,
	label,
	icon: Folder,
	basePath: `/${id}`,
	items: [{ id: `${id}-i`, label: "Item", icon: Folder, path: `/${id}/a` }],
	...extra,
});
const modules = [
	mod("overview", "Visão geral", { shortLabel: "Início" }),
	mod("chats", "Chats"),
	mod("integrations", "Integrações"),
	mod("settings", "Configurações", { shortLabel: "Ajustes" }),
	mod("billing", "Cobrança"),
	mod("team", "Equipe"),
];

describe("NavModule.shortLabel (#1339)", () => {
	it("captions the bottom bar; the full label stays the description", async () => {
		await page.viewport(393, 800);
		const screen = await render(BottomNav, { modules, activeIndex: 0, onSelect: () => {} });
		const tab = screen.getByRole("button", { name: "Ajustes" });
		await expect.element(tab).toBeVisible();
		await expect.element(tab).toHaveAttribute("title", "Configurações");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("no caption is cut or closer than 8px to its neighbour at 320, 360 and 393px", async () => {
		for (const width of [320, 360, 393]) {
			await page.viewport(width, 800);
			const screen = await render(BottomNav, { modules, activeIndex: 0, onSelect: () => {} });
			const labels = [...screen.container.querySelectorAll<HTMLElement>(".ca-bottom-nav__label")];
			for (const l of labels)
				expect(l.scrollWidth, `${width}px ${l.textContent}`).toBeLessThanOrEqual(l.clientWidth);
			const text = labels.map((l) => {
				const r = document.createRange();
				r.selectNodeContents(l);
				return r.getBoundingClientRect();
			});
			for (let i = 1; i < text.length; i++)
				expect(text[i].left - text[i - 1].right, `${width}px gap ${i}`).toBeGreaterThanOrEqual(8);
			screen.unmount();
		}
	});
});
