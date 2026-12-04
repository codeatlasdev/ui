import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("h3-js", () => {
	throw new Error("Cannot find module h3-js");
});

import { hexLayer, tripsLayer } from "./index.js";

afterEach(() => vi.restoreAllMocks());

describe("a missing peer", () => {
	it("logs a clear error and gives no layer for hexLayer without h3-js", async () => {
		const error = vi.spyOn(console, "error").mockImplementation(() => {});
		const layer = await hexLayer({
			data: [{ p: [0, 0] as [number, number] }],
			position: (d) => d.p,
		});
		expect(layer).toBeNull();
		expect(error).toHaveBeenCalledTimes(1);
		expect(String(error.mock.calls[0]?.[0])).toContain('needs the optional peers "h3-js"');
	});

	it("leaves the layers that do not need it alone", async () => {
		const layer = await tripsLayer({
			data: [
				{
					r: [
						[0, 0],
						[1, 1],
					] as [number, number][],
				},
			],
			path: (d) => d.r,
		});
		expect(layer).not.toBeNull();
	});
});
