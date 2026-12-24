import { describe, expect, spyOn, test } from "bun:test";
import { layoutLanes } from "../../src/lib/calendar/model.js";
import { penNode } from "../../src/lib/canvas/board/shapes.js";
import { canvasColor } from "../../src/lib/canvas/core/jsoncanvas.js";
import { assignColors } from "../../src/lib/charts/colors.js";
import { stripGeometry } from "../../src/lib/components/ActivityStrip/strip-scale.js";
import { availabilitySegments } from "../../src/lib/components/AvailabilityBar/segments.js";
import { renderRich } from "../../src/lib/editor/rich.js";
import { emojiLocale } from "../../src/lib/emoji/emoji.js";
import { getGroup } from "../../src/lib/i18n/catalog.js";
import { content } from "../../src/lib/i18n/groups/content.js";
import { shortcut } from "../../src/lib/i18n/groups/shortcut.js";
import { profileFor } from "../../src/lib/sound/profiles.js";
import { searchItems } from "../../src/lib/utils/search.js";
import { formatShortcut } from "../../src/lib/utils/shortcut.js";
import { trendShape } from "../../src/lib/utils/spark.js";

describe("search stays bounded", () => {
	test("a query of 50k characters over 500 items", () => {
		const warn = spyOn(console, "warn").mockImplementation(() => {});
		const items = Array<string>(500).fill("a");
		const from = performance.now();
		const hits = searchItems(items, "a ".repeat(200_000));
		expect(performance.now() - from).toBeLessThan(1000);
		expect(hits).toHaveLength(500);
		warn.mockRestore();
	});
});

describe("a data value from Object.prototype is an unknown value", () => {
	test("colors, variables, locales and profiles", () => {
		expect(canvasColor("constructor")).toBe("constructor");
		expect(renderRich("{{constructor}}", {})).toBe("{{constructor}}");
		expect(getGroup(content, "constructor").blocks).toBe(content.en.blocks);
		expect(emojiLocale("constructor")).toBe("en");
		expect(profileFor("constructor")).toBe(profileFor("system"));
		const pick = assignColors(["constructor"], {
			palette: ["#111111"],
			other: "#999999",
			fixed: {},
		});
		expect(pick.constructor as unknown).toBe("#111111");
	});

	test("a shortcut key called constructor keeps its name", () => {
		expect(formatShortcut("Constructor", false, shortcut.en).aria).toBe("Constructor");
	});
});

describe("large lists are not spread into arguments", () => {
	const many = Array.from({ length: 1_000_000 }, (_, i) => i);

	test("availability, sparkline and activity strip", () => {
		const up = many.map(() => ({ from: 0, to: 10, status: "up" as const }));
		expect(availabilitySegments(up)).toHaveLength(1);
		expect(trendShape(many, "line").line).toStartWith("M");
		expect(() =>
			stripGeometry(
				many.map((a) => ({ a })),
				{ scale: "side", axis: "center" }
			)
		).not.toThrow();
	});

	test("one cluster of overlapping events and one long stroke", () => {
		const chain = many.map((i) => ({ startMin: i * 20, endMin: i * 20 + 30 }) as never);
		expect(layoutLanes(chain)).toHaveLength(many.length);
		const node = penNode(
			"s",
			many.map((x) => ({ x, y: x }))
		);
		expect(node.width).toBeGreaterThan(many.length);
	});
});
