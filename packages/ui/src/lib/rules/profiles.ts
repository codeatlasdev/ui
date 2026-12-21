import type { RuleProfile } from "./types.js";

/**
 * The rules that hold only in some profiles (`"profile"` in `ui-guard.config.json`, #1797), by rule id; every
 * other rule holds in all. Kept out of the registry objects: only the CLI reads it, and `./rules` ships to pages.
 */
export const RULE_PROFILES: Readonly<Record<string, readonly RuleProfile[]>> = {
	// A phone browser's viewport: its bar, notch and keyboard, and a 16 px type floor a desktop window does not have.
	"literal-size": ["web"],
	"viewport-unit": ["web"],
	"vh-offset": ["web"],
	"screen-floor": ["web"],
	"clip-to-screen": ["web"],
	"fixed-bottom-offset": ["web"],
	"safe-area-bottom": ["web"],
	"safe-area-top": ["web"],
};
