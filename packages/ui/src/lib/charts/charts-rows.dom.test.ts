import { describe, expect, it } from "bun:test";
import { render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import ApprovalCard from "../components/Chat/ApprovalCard.svelte";
import Screen from "../components/Screen/Screen.svelte";
import WorkspaceFrame from "../components/WorkspaceFrame/WorkspaceFrame.svelte";
import ChartCard from "./ChartCard.svelte";
import RankedBar from "./RankedBar.svelte";
import SegmentedBar from "./SegmentedBar.svelte";

// #1811: rows of app data were keyed by their label, so two equal labels (a placeholder state reserving rows,
// two stages both named "Follow-up") threw each_key_duplicate and took the page down. Every row renders.
const twice = [
	{ label: "Follow-up", value: 3 },
	{ label: "Follow-up", value: 5 },
];
const blank = [
	{ label: "", value: 0 },
	{ label: "", value: 0 },
];

describe("lists with repeated labels render every row", () => {
	for (const items of [twice, blank]) {
		const name = items === twice ? "equal labels" : "empty labels";
		it(`RankedBar: ${name}`, () => {
			const screen = render(RankedBar, { items, label: "Funnel" });
			expect(screen.container.querySelectorAll(".ca-ranked-bar__row")).toHaveLength(2);
		});
		it(`SegmentedBar: ${name}`, () => {
			const screen = render(SegmentedBar, { items, label: "Split" });
			expect(screen.container.querySelectorAll(".ca-segmented-bar__item")).toHaveLength(2);
		});
	}

	it("ChartCard: two series with one name keep two legend entries", () => {
		const series = [{ name: "Revenue" }, { name: "Revenue" }];
		const screen = render(ChartCard, { title: "Sales", series });
		expect(screen.container.querySelectorAll(".ca-chart-card__legend-item")).toHaveLength(2);
	});

	it("ApprovalCard: repeated detail labels", () => {
		const details = [
			{ label: "Path", value: "/a" },
			{ label: "Path", value: "/b" },
		];
		const screen = render(ApprovalCard, { summary: "Write two files", details, autofocus: false });
		expect(screen.getByText("/a")).toBeTruthy();
		expect(screen.getByText("/b")).toBeTruthy();
	});

	it("Screen: repeated status labels", () => {
		const status = [
			{ tone: "success" as const, label: "Synced" },
			{ tone: "success" as const, label: "Synced" },
		];
		const screen = render(Screen, { kind: "record", title: "Order", status, children: () => {} });
		expect(screen.container.querySelectorAll(".ca-status-chip")).toHaveLength(2);
	});

	it("WorkspaceFrame: repeated status chip labels", () => {
		const statusChips = [{ label: "Synced" }, { label: "Synced" }];
		const screen = render(WorkspaceFrame, { statusChips, children: () => {} });
		expect(
			[...screen.container.querySelectorAll("*")].filter(
				(e) => e.children.length === 0 && e.textContent === "Synced"
			)
		).toHaveLength(2);
	});
});
