import { expect, it } from "bun:test";
import { reportText, type RunSummary } from "../../src/cli/migrate-report.ts";

const minor: RunSummary = {
	from: 5,
	to: 5,
	ranged: true,
	write: false,
	changed: [],
	checked: [],
	left: [],
	review: [],
	behaviour: "Behaviour changes 5.2 -> 5.3 (1); nothing is rewritten, check each:\n- one",
	acknowledged: [],
};

it("opens a minor with its changes, not with the codemods it does not have", () => {
	expect(reportText(minor).join("\n").trimStart()).toStartWith("Behaviour changes 5.2 -> 5.3");
	expect(reportText({ ...minor, behaviour: undefined })[0]).toStartWith(
		"Nothing to rewrite for 5 -> 5"
	);
});
