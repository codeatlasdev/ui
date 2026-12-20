import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DIST } from "../_helpers/dist.ts";
import { mcpBuilt, useMcpServer } from "./mcp-server";

// get_equivalent over the real stdio server: needs `bun run build` (dist/bin + dist/equivalents.json).
const built = mcpBuilt("equivalents.json");

describe.skipIf(!built)("ca-ui-mcp get_equivalent (#383)", () => {
	const server = useMcpServer();
	const call = (args: Record<string, unknown> = {}) => server.call("get_equivalent", args);

	it("answers a shadcn name with the target, its import path and the prop mapping", async () => {
		const { error, text } = await call({ name: "Button" });
		expect(error).toBe(false);
		expect(text).toContain("Button (@codeatlasdev/ui)");
		expect(text).toContain("variant=outline -> variant=outlined");
	});

	it("also answers by Radix package and MUI name", async () => {
		expect((await call({ name: "@radix-ui/react-dialog" })).text).toContain("Dialog");
		expect((await call({ name: "Autocomplete" })).text).toContain("Combobox");
	});

	// The real table loses its gap rows as the gaps close; the answer for one is only checked while one exists.
	const gap = built
		? (
				JSON.parse(readFileSync(join(DIST, "equivalents.json"), "utf8")) as {
					rows: { shadcn: string; gap?: number }[];
				}
			).rows.find((r) => r.gap !== undefined)
		: undefined;

	it.skipIf(!gap)(
		"says there is no equivalent, names the gap issue and the workaround",
		async () => {
			const { error, text } = await call({ name: gap?.shadcn ?? "" });
			expect(error).toBe(false);
			expect(text).toContain("No equivalent");
			expect(text).toMatch(/gap #\d+/);
			expect(text).toContain("workaround");
		}
	);

	it("errors on an unknown name and lists the shadcn components without a name", async () => {
		expect((await call({ name: "NoSuchThing" })).error).toBe(true);
		const { text } = await call();
		expect(text).toContain("Accordion");
		expect(text).toContain("Tooltip");
	});
});
