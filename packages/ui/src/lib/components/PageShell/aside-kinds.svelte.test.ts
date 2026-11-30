import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import Host from "./AsideKinds.test.svelte";

// #1055: the companion column takes the proportion of what it holds, in every page layout that has one:
// a live preview (2/5 of the split, 26-44rem), a properties panel (20rem) or help (18rem). `stickyOffset`
// sticks it under a fixed bar and lets a tall aside scroll inside instead of running off the screen.
const COMPS = ["PageShell", "AppForm", "AppSettings", "PageFrame"] as const;
const rem = () => Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
async function mount(props: Parameters<typeof render<typeof Host>>[1]) {
	await page.viewport(1600, 900);
	const screen = await render(Host, props);
	await settled();
	const aside = screen.container.querySelector("aside") as HTMLElement;
	const grid = aside.parentElement as HTMLElement;
	const cs = getComputedStyle(grid);
	const inner =
		grid.clientWidth - Number.parseFloat(cs.paddingLeft) - Number.parseFloat(cs.paddingRight);
	return { screen, aside, inner };
}

describe("aside kinds (#1055)", () => {
	afterEach(async () => {
		await page.viewport(1280, 720);
	});

	for (const comp of COMPS) {
		it(`${comp}: properties 20rem, help 18rem`, async () => {
			const a = await mount({ comp, asideKind: "properties" });
			expect(Math.round(a.aside.getBoundingClientRect().width)).toBe(20 * rem());
			a.screen.unmount();
			const b = await mount({ comp, asideKind: "help" });
			expect(Math.round(b.aside.getBoundingClientRect().width)).toBe(18 * rem());
		});

		it(`${comp}: preview takes 2/5 of the split, between 26 and 44rem`, async () => {
			const { screen, aside, inner } = await mount({ comp, asideKind: "preview" });
			const want = Math.min(44 * rem(), Math.max(26 * rem(), 0.4 * inner));
			expect(Math.abs(aside.getBoundingClientRect().width - want)).toBeLessThan(2);
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		});

		it(`${comp}: stickyOffset sticks under a bar and a tall aside scrolls inside`, async () => {
			const { screen, aside } = await mount({ comp, stickyOffset: "64px", tall: true });
			expect(getComputedStyle(aside).top).toBe("64px");
			expect(aside.getBoundingClientRect().height).toBeLessThanOrEqual(900 - 64);
			expect(aside.scrollHeight).toBeGreaterThan(aside.clientHeight);
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		});
	}

	it("an explicit asideWidth wins over the kind", async () => {
		const { aside } = await mount({ comp: "PageShell", asideKind: "preview", asideWidth: "15rem" });
		expect(Math.round(aside.getBoundingClientRect().width)).toBe(15 * rem());
	});
});
