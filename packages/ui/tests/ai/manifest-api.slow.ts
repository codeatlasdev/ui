import { describe, expect, it } from "bun:test";
import { buildManifest } from "../../scripts/build-manifest.ts";

const manifest = buildManifest();
const byName = (n: string) => manifest.components.find((c) => c.name === n)!;

describe("instance methods (#2452)", () => {
	it("lists what `bind:this` can call, with its signature and doc", () => {
		expect(byName("VideoPlayer").methods).toEqual([
			expect.objectContaining({
				name: "play",
				signature: "play()",
				description: expect.any(String),
			}),
			expect.objectContaining({ name: "pause", signature: "pause()" }),
		]);
		expect(byName("FileUpload").methods?.map((m) => m.name)).toContain("open");
		expect(byName("Button").methods).toBeUndefined();
	});

	it("has a doc line on every method and every snippet but plain `children`", () => {
		const bare = manifest.components.flatMap((c) =>
			[...c.snippets.filter((s) => s.name !== "children"), ...(c.methods ?? [])]
				.filter((x) => !x.description)
				.map((x) => `${c.name}.${x.name}`)
		);
		expect(bare).toEqual([]);
		expect(byName("FileUpload").snippets.find((s) => s.name === "children")?.description).toContain(
			"drop zone"
		);
	});
});

describe("tokens a component cannot draw without (#2429)", () => {
	it("lists every --ca-* its CSS reads with no fallback", () => {
		const { requires, styling } = byName("VideoPlayer");
		expect(requires).toContain("--ca-space-2");
		expect(requires).toContain("--ca-radius-md");
		expect(requires).not.toContain("--ca-video-max-h");
		expect(requires!.filter((v) => styling.variables.includes(v))).toEqual([]);
	});
});
