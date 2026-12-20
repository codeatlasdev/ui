import { describe, expect, it } from "bun:test";
import { render } from "svelte/server";
import OnboardingChecklist from "../OnboardingChecklist/OnboardingChecklist.svelte";
import Tip from "./Tip.svelte";

describe("Tip and OnboardingChecklist SSR (#1166)", () => {
	it("a Tip leaves nothing in the server HTML, so a dismissed one cannot mismatch", () => {
		const { body } = render(Tip, { props: { id: "export", userId: "u1" } });
		expect(body).not.toContain("ca-tip");
		expect(body).not.toContain("Dismiss");
	});

	it("a checklist with no steps for the role leaves nothing", () => {
		const { body } = render(OnboardingChecklist, {
			props: { role: "guest", steps: [{ id: "a", title: "A", roles: ["admin"] }] },
		});
		expect(body.replace(/<!--.*?-->/g, "").trim()).toBe("");
	});
});
