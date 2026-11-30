import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import BetaBadge from "./BetaBadge.svelte";

describe("BetaBadge", () => {
	it("is an inline pill labelled Beta from the catalog", async () => {
		const screen = await render(BetaBadge, {});
		const pill = q(screen.container, ".ca-badge--inline");
		expect(pill.textContent?.trim()).toBe("Beta");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("takes a custom label and forwards attributes to the pill", async () => {
		const screen = await render(BetaBadge, { label: "Preview", "data-testid": "b" });
		const pill = q(screen.container, '[data-testid="b"]');
		expect(pill.textContent?.trim()).toBe("Preview");
		expect(pill.classList.contains("ca-badge--inline")).toBe(true);
	});
});
