import { describe, expect, it } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import RecordList from "./RecordList.svelte";

describe("RecordList with repeated column headers (#2505)", () => {
	it("renders two equal labels without throwing", () => {
		const { container } = render(RecordList, {
			labels: ["Name", "Total", "Total"],
			columns: "1fr",
		});
		expect(container.textContent?.match(/Total/g)).toHaveLength(2);
	});
});
