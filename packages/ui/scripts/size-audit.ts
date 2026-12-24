import { peers } from "./size-chat.ts";
/** The budget of the audit client of the dev server, and the parts of a detector run that load on their own. */
import { type Entry } from "./size-lib.js";

/** The chunk of `data-ca-audit-ignore`. */
export const IGNORE = ["*/ignore.js"];

/**
 * Never built into an app: measured so what it pulls in (detectors, rules) is seen (#1584). Its lazy chunks are counted
 * by their own entries: the craft detectors, emptiness in `./testing`.
 */
export const DEV_AUDIT: Entry = peers("dev audit client (dev server only)", "dev/audit-client.js", [
	"*/detectors/craft.js",
	"*/detectors/emptiness.js",
	"*/focus-after-tap.js",
	...IGNORE,
]);
