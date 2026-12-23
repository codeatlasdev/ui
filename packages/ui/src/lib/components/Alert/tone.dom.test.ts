import { describe, expect, it } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { componentTokens } from "../../theme/components.ts";
import Alert from "./Alert.svelte";

const classes = (tone?: "quiet" | "tinted") =>
	render(Alert, { severity: "info", tone }).container.querySelector(".ca-alert")?.className ?? "";

describe("Alert tone", () => {
	it("leaves the theme in charge unless the call says otherwise", () => {
		expect(classes()).not.toMatch(/quiet|tinted/);
		expect(classes("tinted")).toContain("ca-alert--tinted");
		expect(classes("quiet")).toContain("ca-alert--quiet");
	});

	it("has one theme key for the tinted look", () => {
		expect(componentTokens({ alert: { tone: "tinted" } })).toEqual({ "--ca-alert-tint": "100%" });
		expect(componentTokens({ alert: { tone: "quiet" } })).toEqual({ "--ca-alert-tint": "0%" });
	});
});
