import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import TrendBadge from "./TrendBadge.svelte";

const tone = (c: HTMLElement) =>
	q(c, ".ca-badge")
		.className.match(/ca-badge--(\w+)/g)
		?.join(" ");

describe("TrendBadge", () => {
	it("-5 with goodWhen=down is a success pill", async () => {
		const screen = await render(TrendBadge, { value: -5, goodWhen: "down" });
		const pill = q(screen.container, ".ca-badge");
		expect(pill.classList.contains("ca-badge--success")).toBe(true);
		expect(pill.textContent).toContain("-5%");
		expect(pill.textContent).toContain("better");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("+5 with goodWhen=down is a danger pill, worse", async () => {
		const screen = await render(TrendBadge, { value: 5, goodWhen: "down" });
		expect(tone(screen.container)).toContain("ca-badge--danger");
		expect(q(screen.container, ".ca-badge").textContent).toContain("worse");
	});

	it("goodWhen defaults to up: a rise is success, a fall is danger", async () => {
		const up = await render(TrendBadge, { value: 12.34 });
		expect(tone(up.container)).toContain("ca-badge--success");
		expect(q(up.container, ".ca-badge").textContent).toContain("+12.3%");
		const down = await render(TrendBadge, { value: -2 });
		expect(tone(down.container)).toContain("ca-badge--danger");
	});

	it("zero and goodWhen=neutral carry no judgement", async () => {
		const zero = await render(TrendBadge, { value: 0 });
		expect(tone(zero.container)).toContain("ca-badge--neutral");
		expect(q(zero.container, ".ca-badge").textContent).not.toMatch(/better|worse/);
		const neutral = await render(TrendBadge, { value: 9, goodWhen: "neutral" });
		expect(tone(neutral.container)).toContain("ca-badge--neutral");
		expect(await checkA11y(neutral.container)).toHaveNoViolations();
	});

	it("the digits never shift width: tabular numerals", async () => {
		const screen = await render(TrendBadge, { value: 3 });
		expect(getComputedStyle(q(screen.container, ".ca-badge")).fontVariantNumeric).toContain(
			"tabular-nums"
		);
	});
});
