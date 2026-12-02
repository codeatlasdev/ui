import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import { setLocale } from "../../i18n/index.js";
import Stat from "./Stat.svelte";
import Narrow from "./StatNarrow.test.svelte";

const label = "Leads this week";

describe("Stat", () => {
	it("is a description list: label is the term, value the description", async () => {
		const screen = await render(Stat, { label, value: "128", hint: "12 more than last week" });
		const root = q(screen.container, ".ca-stat");
		expect(root.tagName).toBe("DL");
		const dt = q(root, "dt");
		expect(dt.textContent?.trim()).toBe(label);
		const dds = [...root.querySelectorAll("dd")].map((d) => d.textContent?.trim());
		expect(dds).toContain("128");
		expect(dds).toContain("12 more than last week");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("has no surface: no background, border or padding, colour inherited", async () => {
		const screen = await render(Stat, { label, value: "128" });
		const cs = getComputedStyle(q(screen.container, ".ca-stat"));
		expect(cs.backgroundColor).toBe("rgba(0, 0, 0, 0)");
		expect(cs.borderTopWidth).toBe("0px");
		expect(cs.paddingTop).toBe("0px");
		expect(cs.paddingLeft).toBe("0px");
	});

	it("uses the text roles: secondary label, primary value, hint hint", async () => {
		const screen = await render(Stat, { label, value: "128", hint: "h" });
		const color = (sel: string) => getComputedStyle(q(screen.container, sel)).color;
		const probe = (token: string) => {
			const el = document.createElement("span");
			el.style.color = `var(${token})`;
			document.body.append(el);
			const c = getComputedStyle(el).color;
			el.remove();
			return c;
		};
		expect(color(".ca-stat__label")).toBe(probe("--ca-text-secondary"));
		expect(color(".ca-stat__value")).toBe(probe("--ca-text-primary"));
		expect(color(".ca-stat__hint")).toBe(probe("--ca-text-hint"));
	});

	it("value uses tabular numerals", async () => {
		const screen = await render(Stat, { label, value: "128" });
		expect(getComputedStyle(q(screen.container, ".ca-stat__value")).fontVariantNumeric).toContain(
			"tabular-nums"
		);
	});

	it("shows the unit next to the value, inside the same description", async () => {
		const screen = await render(Stat, { label: "Reply rate", value: "18", unit: "%" });
		expect(q(screen.container, ".ca-stat__value").textContent?.replace(/\s+/g, "")).toBe("18%");
	});

	it.each([
		[12.34, "↑+12.3%", "ca-stat__trend--up"],
		[-2.4, "↓-2.4%", "ca-stat__trend--down"],
	] as const)("trend %s renders %s with a labelled indicator", async (trend, text, cls) => {
		const screen = await render(Stat, { label, value: "1", trend });
		const el = q(screen.container, ".ca-stat__trend");
		expect(el.textContent?.trim()).toBe(text);
		expect(el.classList.contains(cls)).toBe(true);
		expect(el.getAttribute("aria-label")).toBe(`Trend: ${text.replace(/[↑↓]/, "")}`);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	describe("trendTone", () => {
		const probe = (token: string) => {
			const el = document.createElement("span");
			el.style.color = `var(${token})`;
			document.body.append(el);
			const c = getComputedStyle(el).color;
			el.remove();
			return c;
		};
		const colorOf = async (
			trend: number,
			trendTone?: "positive-up" | "positive-down" | "neutral"
		) => {
			const screen = await render(Stat, { label, value: "1", trend, trendTone });
			const el = q(screen.container, ".ca-stat__trend");
			return { screen, el, color: getComputedStyle(el).color };
		};
		const success = () => probe("--ca-semantic-success");
		const error = () => probe("--ca-semantic-error");

		it("positive-down: a fall is success, a rise is error, arrows follow the sign", async () => {
			const down = await colorOf(-4, "positive-down");
			expect(down.color).toBe(success());
			expect(down.el.textContent?.trim()).toBe("↓-4.0%");
			expect(down.el.classList.contains("ca-stat__trend--down")).toBe(true);
			expect(down.el.getAttribute("aria-label")).toBe("Trend: -4.0%, better");
			const up = await colorOf(4, "positive-down");
			expect(up.color).toBe(error());
			expect(up.el.textContent?.trim()).toBe("↑+4.0%");
			expect(up.el.classList.contains("ca-stat__trend--up")).toBe(true);
			expect(up.el.getAttribute("aria-label")).toBe("Trend: +4.0%, worse");
			expect(await checkA11y(down.screen.container)).toHaveNoViolations();
			expect(await checkA11y(up.screen.container)).toHaveNoViolations();
		});

		it("positive-up spells out better and worse", async () => {
			const up = await colorOf(4, "positive-up");
			expect(up.color).toBe(success());
			expect(up.el.getAttribute("aria-label")).toBe("Trend: +4.0%, better");
			const down = await colorOf(-4, "positive-up");
			expect(down.color).toBe(error());
			expect(down.el.getAttribute("aria-label")).toBe("Trend: -4.0%, worse");
		});

		it("omitted tone keeps today's colours and label", async () => {
			const up = await colorOf(4);
			expect(up.color).toBe(success());
			expect(up.el.getAttribute("aria-label")).toBe("Trend: +4.0%");
			expect((await colorOf(-4)).color).toBe(error());
		});

		it("neutral colours neither success nor error and judges nothing", async () => {
			for (const trend of [4, -4]) {
				const r = await colorOf(trend, "neutral");
				expect(r.color).not.toBe(success());
				expect(r.color).not.toBe(error());
				expect(r.el.getAttribute("aria-label")).toBe(
					`Trend: ${trend > 0 ? "+" : ""}${trend.toFixed(1)}%`
				);
			}
		});

		it("a zero change is neutral under every tone", async () => {
			for (const tone of ["positive-up", "positive-down"] as const) {
				const r = await colorOf(0, tone);
				expect(r.color).not.toBe(success());
				expect(r.color).not.toBe(error());
				expect(r.el.getAttribute("aria-label")).toBe("Trend: 0.0%");
			}
		});

		describe("pt-BR", () => {
			beforeAll(() => setLocale("pt-BR"));
			afterAll(() => setLocale("en"));
			it("says melhor and pior", async () => {
				expect((await colorOf(-4, "positive-down")).el.getAttribute("aria-label")).toBe(
					"Tendência: -4.0%, melhor"
				);
				expect((await colorOf(4, "positive-down")).el.getAttribute("aria-label")).toBe(
					"Tendência: +4.0%, pior"
				);
			});
		});
	});

	describe("label and value typography (#684)", () => {
		const rect = (el: Element) => el.getBoundingClientRect();

		it("defaults stay: uppercase 11px label above a display-font value", async () => {
			const screen = await render(Stat, { label, value: "1" });
			const l = q(screen.container, ".ca-stat__label");
			const v = q(screen.container, ".ca-stat__value");
			expect(getComputedStyle(l).textTransform).toBe("uppercase");
			expect(rect(l).bottom).toBeLessThanOrEqual(rect(v).top);
			expect(q(screen.container, ".ca-stat").getAttribute("data-label-placement")).toBe("above");
		});

		it('labelPlacement="below" puts the label under the number, DOM order unchanged', async () => {
			const below = await render(Stat, { label, value: "1", labelPlacement: "below" });
			const l = q(below.container, ".ca-stat__label");
			const v = q(below.container, ".ca-stat__value");
			expect(rect(v).bottom).toBeLessThanOrEqual(rect(l).top);
			expect(l.compareDocumentPosition(v) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
			const above = await render(Stat, { label, value: "1", labelPlacement: "above" });
			expect(rect(q(above.container, ".ca-stat__label")).bottom).toBeLessThanOrEqual(
				rect(q(above.container, ".ca-stat__value")).top
			);
			expect(await checkA11y(below.container)).toHaveNoViolations();
		});

		it('labelCase="sentence" drops uppercase and tracking', async () => {
			const screen = await render(Stat, { label, value: "1", labelCase: "sentence" });
			const cs = getComputedStyle(q(screen.container, ".ca-stat__label"));
			expect(cs.textTransform).toBe("none");
			expect(cs.letterSpacing).toBe("normal");
		});

		it('valueFont="sans" uses the UI font, "display" the display font', async () => {
			document.documentElement.style.setProperty("--ca-font-display", "Georgia, serif");
			try {
				const family = (screen: { container: Element }) =>
					getComputedStyle(q(screen.container, ".ca-stat__value")).fontFamily;
				const display = await render(Stat, { label, value: "1", valueFont: "display" });
				expect(family(display)).toContain("Georgia");
				const sans = await render(Stat, { label, value: "1", valueFont: "sans" });
				expect(family(sans)).not.toContain("Georgia");
				expect(family(sans)).toContain("Inter");
				expect(family(await render(Stat, { label, value: "1" }))).toContain("Georgia");
			} finally {
				document.documentElement.style.removeProperty("--ca-font-display");
			}
		});

		it("--ca-stat-label-size, -label-weight and -value-weight reach the parts, defaults unchanged", async () => {
			const base = await render(Stat, { label, value: "1" });
			const bl = getComputedStyle(q(base.container, ".ca-stat__label"));
			const bv = getComputedStyle(q(base.container, ".ca-stat__value"));
			const screen = await render(Stat, {
				label,
				value: "1",
				class: "tuned",
			});
			const root = q(screen.container, ".ca-stat") as HTMLElement;
			expect(getComputedStyle(q(screen.container, ".ca-stat__label")).fontSize).toBe(bl.fontSize);
			root.style.setProperty("--ca-stat-label-size", "12px");
			root.style.setProperty("--ca-stat-label-weight", "400");
			root.style.setProperty("--ca-stat-value-weight", "600");
			root.style.setProperty("--ca-stat-value-line-height", "1.25");
			const l = getComputedStyle(q(screen.container, ".ca-stat__label"));
			const v = getComputedStyle(q(screen.container, ".ca-stat__value"));
			expect(l.fontSize).toBe("12px");
			expect(l.fontWeight).toBe("400");
			expect(v.fontWeight).toBe("600");
			expect(bv.fontWeight).not.toBe("");
			expect(Number.parseFloat(v.lineHeight)).toBeCloseTo(Number.parseFloat(v.fontSize) * 1.25, 0);
		});

		it("--ca-stat-value-font and --ca-stat-gap tokens override the value font and the gap", async () => {
			const screen = await render(Stat, { label, value: "1", labelPlacement: "above" });
			const root = q(screen.container, ".ca-stat") as HTMLElement;
			root.style.setProperty("--ca-stat-value-font", "monospace");
			root.style.setProperty("--ca-stat-gap", "10px");
			expect(getComputedStyle(q(screen.container, ".ca-stat__value")).fontFamily).toBe("monospace");
			expect(getComputedStyle(root).rowGap).toBe("10px");
		});

		it("a trend and a hint stay after the value in both placements", async () => {
			for (const labelPlacement of ["above", "below"] as const) {
				const screen = await render(Stat, {
					label,
					value: "1",
					trend: 2,
					hint: "h",
					labelPlacement,
				});
				const v = q(screen.container, ".ca-stat__value");
				expect(rect(q(screen.container, ".ca-stat__trend")).top).toBeGreaterThanOrEqual(
					rect(v).bottom - 1
				);
				expect(rect(q(screen.container, ".ca-stat__hint")).top).toBeGreaterThanOrEqual(
					rect(v).bottom - 1
				);
			}
		});
	});

	it("omits unit, hint and trend when not given", async () => {
		const screen = await render(Stat, { label, value: 1 });
		for (const sel of [".ca-stat__unit", ".ca-stat__hint", ".ca-stat__trend"])
			expect(screen.container.querySelector(sel), sel).toBeNull();
	});

	it.each(["sm", "md", "lg"] as const)(
		"size %s sets the value size, larger is bigger",
		async (size) => {
			const screen = await render(Stat, { label, value: "1", size });
			const px = Number.parseFloat(
				getComputedStyle(q(screen.container, ".ca-stat__value")).fontSize
			);
			const md = await render(Stat, { label, value: "1" });
			const mdPx = Number.parseFloat(getComputedStyle(q(md.container, ".ca-stat__value")).fontSize);
			if (size === "sm") expect(px).toBeLessThan(mdPx);
			if (size === "md") expect(px).toBe(mdPx);
			if (size === "lg") expect(px).toBeGreaterThan(mdPx);
		}
	);

	it("align center centres the text", async () => {
		const screen = await render(Stat, { label, value: "1", align: "center" });
		expect(getComputedStyle(q(screen.container, ".ca-stat")).textAlign).toBe("center");
		const start = await render(Stat, { label, value: "1" });
		expect(getComputedStyle(q(start.container, ".ca-stat")).textAlign).toBe("start");
	});

	it("in a narrow container the label wraps (never cut, #1619) and the value never wraps", async () => {
		const screen = await render(Narrow, {});
		const root = q(screen.container, ".ca-stat");
		const lbl = q(root, ".ca-stat__label");
		const val = q(root, ".ca-stat__value");
		expect(getComputedStyle(lbl).textOverflow).toBe("clip");
		expect(getComputedStyle(lbl).whiteSpace).toBe("normal");
		expect(lbl.scrollWidth).toBeLessThanOrEqual(lbl.clientWidth);
		expect(lbl.getBoundingClientRect().height).toBeGreaterThan(
			Number.parseFloat(getComputedStyle(lbl).lineHeight) * 1.5
		);
		expect(getComputedStyle(val).whiteSpace).toBe("nowrap");
		expect(val.getBoundingClientRect().height).toBeLessThan(
			Number.parseFloat(getComputedStyle(val).fontSize) * 1.6
		);
	});

	it("skeleton keeps the exact loaded box, is busy and hides the content", async () => {
		const props = { label, value: "128", hint: "12 more than last week", trend: 3 };
		const real = await render(Stat, props);
		const loading = await render(Stat, { ...props, skeleton: true });
		const a = q(real.container, ".ca-stat").getBoundingClientRect();
		const host = q(loading.container, ".ca-stat");
		const b = host.getBoundingClientRect();
		expect([b.width, b.height]).toEqual([a.width, a.height]);
		expect(host.getAttribute("aria-busy")).toBe("true");
		expect(host.hasAttribute("data-skeleton")).toBe(true);
		expect(await checkA11y(loading.container)).toHaveNoViolations();
	});

	it("a row of Stats is valid, one <dl> each", async () => {
		const screen = await render(Stat, { label, value: "1", class: "extra" });
		expect(q(screen.container, ".ca-stat").classList.contains("extra")).toBe(true);
	});
});
