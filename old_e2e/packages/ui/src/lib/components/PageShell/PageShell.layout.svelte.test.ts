import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import Host from "./PageShellLayout.test.svelte";

const rect = (el: Element) => el.getBoundingClientRect();
const rem = () => Number.parseFloat(getComputedStyle(document.documentElement).fontSize);

async function mount(props: Parameters<typeof render<typeof Host>>[1], vw = 1440) {
	await page.viewport(vw, 900);
	const screen = await render(Host, props);
	await settled();
	const q = (s: string) => screen.container.querySelector(s) as HTMLElement;
	return {
		screen,
		shell: q(".ca-page-shell"),
		main: q(".ca-page-shell__main"),
		aside: q(".ca-page-shell__aside"),
	};
}

describe("PageShell aside and width (#342)", () => {
	afterEach(async () => {
		await page.viewport(1280, 720);
	});

	it("an aside sits right of the content on a wide shell and sticks", async () => {
		const { screen, main, aside } = await mount({ withAside: true });
		expect(aside.tagName).toBe("ASIDE");
		expect(rect(aside).left).toBeGreaterThanOrEqual(rect(main).right);
		expect(Math.abs(rect(aside).top - rect(main).top)).toBeLessThan(1);
		expect(getComputedStyle(aside).position).toBe("sticky");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("the aside is named so the landmark is distinguishable", async () => {
		const { aside } = await mount({ withAside: true, asideLabel: "Section index" });
		expect(aside.getAttribute("aria-label")).toBe("Section index");
	});

	it("the aside falls below the content on a narrow shell", async () => {
		const { screen, main, aside } = await mount({ withAside: true }, 800);
		expect(rect(aside).top).toBeGreaterThanOrEqual(rect(main).bottom);
		expect(getComputedStyle(aside).position).not.toBe("sticky");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("width=reading caps the content column at 46rem", async () => {
		const { screen, main } = await mount({ width: "reading" });
		expect(rect(main).width).toBeLessThanOrEqual(46 * rem() + 0.5);
		expect(rect(main).width).toBeGreaterThan(45 * rem());
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("width=reading keeps the aside next to the capped column", async () => {
		const { main, aside } = await mount({ width: "reading", withAside: true });
		expect(rect(main).width).toBeLessThanOrEqual(46 * rem() + 0.5);
		expect(rect(aside).left).toBeGreaterThanOrEqual(rect(main).right);
	});

	it("without aside or width the column fills the shell as before", async () => {
		const { shell, main } = await mount({});
		expect(rect(main).width).toBeGreaterThan(rect(shell).width - 100);
	});
});

describe("PageShell layout recipes (#1080)", () => {
	afterEach(async () => {
		await page.viewport(1280, 720);
	});
	const gaps = (shell: HTMLElement) => {
		const r = rect(shell);
		return { start: r.left, end: window.innerWidth - r.right };
	};

	for (const vw of [1920, 2560]) {
		it(`record at ${vw}px: capped at 90rem and centred`, async () => {
			const { shell } = await mount({ layout: "record" }, vw);
			expect(rect(shell).width).toBeLessThanOrEqual(90 * rem() + 0.5);
			expect(rect(shell).width).toBeGreaterThan(89 * rem());
			const g = gaps(shell);
			expect(Math.abs(g.start - g.end)).toBeLessThan(1);
		});
	}

	it("dashboard and settings take the record width", async () => {
		for (const layout of ["dashboard", "settings"] as const) {
			const { screen, shell } = await mount({ layout }, 2560);
			expect(Math.round(rect(shell).width)).toBe(90 * rem());
			screen.unmount();
		}
	});

	it("table at 2560px: capped at 120rem and anchored to the start", async () => {
		const { shell } = await mount({ layout: "table" }, 2560);
		expect(Math.round(rect(shell).width)).toBe(120 * rem());
		expect(rect(shell).left).toBe(0);
	});

	it("fluid at 2560px: no cap", async () => {
		const { shell } = await mount({ layout: "fluid" }, 2560);
		expect(Math.round(rect(shell).width)).toBe(2560);
	});

	it("form: the content column is 56rem, under the title, with the aside beside it", async () => {
		const { screen, shell, main, aside } = await mount({ layout: "form", withAside: true }, 2560);
		expect(Math.round(rect(main).width)).toBe(56 * rem());
		const title = screen.getByRole("heading", { level: 1 }).element();
		expect(Math.abs(rect(main).left - rect(title).left)).toBeLessThan(1);
		expect(rect(aside).left).toBeGreaterThanOrEqual(rect(main).right);
		expect(rect(shell).width).toBeLessThanOrEqual(90 * rem() + 0.5);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("maxWidth still wins over the recipe", async () => {
		const { shell } = await mount({ layout: "table", maxWidth: "600px" }, 2560);
		expect(Math.round(rect(shell).width)).toBe(600);
	});

	it("record at 772px keeps a wide tab strip whole: it scrolls, the page does not", async () => {
		const { screen } = await mount({ layout: "record", withTabs: true }, 772);
		const list = screen.getByRole("tablist").element() as HTMLElement;
		const scroller = (list.closest(".ca-tabs__scroll") ?? list) as HTMLElement;
		expect(scroller.scrollWidth).toBeGreaterThan(scroller.clientWidth);
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
		const last = screen.getByRole("tab", { name: "Advanced settings" }).element();
		last.scrollIntoView({ inline: "end", block: "nearest" });
		await settled();
		expect(rect(last).right).toBeLessThanOrEqual(window.innerWidth);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
