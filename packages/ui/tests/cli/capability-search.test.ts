import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ALIASES } from "../../src/cli/aliases.ts";
import { searchCapability, type Searchable } from "../../src/cli/capability-search.ts";
import { built, DIST } from "../_helpers/dist.ts";

const manifest: Searchable | undefined = built("components.json")
	? JSON.parse(readFileSync(join(DIST, "components.json"), "utf8"))
	: undefined;
const top = (query: string, n = 3) => searchCapability(manifest!, query, n).map((h) => h.name);

describe.skipIf(!manifest)("searching by what it does (#2439)", () => {
	it.each([
		["radio cards grid", "RadioGroup"],
		["inset grouped list", "SettingItem"],
		["callout tone", "Alert"],
		["drop area content", "FileUpload"],
		["upload camera paste", "FileUpload"],
		["chat scroll follow", "VirtualList"],
		["card close button", "Card"],
		["list row", "SettingItem"],
		["paste", "FileUpload"],
		["stop polling a failing request", "createResource"],
		["load data from the server with loading and error", "createResource"],
		["save form and show server errors", "useForm"],
		["ask before leaving with unsaved changes", "createDirtyGuard"],
		["live updates from server without reconnect loop", "createEventStream"],
		["list filters kept in the URL", "writeUrlState"],
		["test a component in bun", "testing/bun"],
		["change brand colors dark theme", "defineTheme"],
		["bulk select rows and delete", "DataTable"],
		["polling", "createResource"],
		["realtime", "createEventStream"],
	])("%s -> %s", (query, name) => expect(top(query)).toContain(name));

	it("finds nothing for words no entry has", () => {
		expect(top("zzzz qqqq")).toEqual([]);
	});
});

describe.skipIf(!manifest)("names from other kits (#2422)", () => {
	it("points every alias at a name the package has", () => {
		const real = new Set([...manifest!.components, ...manifest!.exports].map((e) => e.name));
		expect(Object.values(ALIASES).filter(([to]) => !real.has(to))).toEqual([]);
		expect(Object.keys(ALIASES).filter((from) => real.has(from) && from !== "Table")).toEqual([]);
	});
});
