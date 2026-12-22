// What each `codeatlas-ui` command takes: the one table its options are parsed from, checked against and printed from
// (#2171), so an option without help text cannot exist. An option is written the way help shows it: `write` is a
// switch, `dir <path>` needs a value, `agents [list]` takes one or none.

import { BROWSER_SPECS } from "./browser.ts";
import { CODE_SPECS } from "./code.ts";
import { PROJECT_SPECS } from "./project.ts";
import type { CommandSpec } from "./types.ts";

/** In the order help lists them: set up, write code, look at the result. */
export const SPECS: Record<string, CommandSpec> = {
	...PROJECT_SPECS,
	...CODE_SPECS,
	...BROWSER_SPECS,
};
