import { components } from "./components.js";
import { controls } from "./controls.js";
import { craft } from "./craft.js";
import { finish } from "./finish.js";
import { hidden } from "./hidden.js";
import { layout } from "./layout.js";
import { motion, states } from "./motion.js";
import { actions, surfaces } from "./overlays.js";
import { color, text } from "./reading.js";
import { runtime } from "./runtime.js";
import { targets } from "./targets.js";
import type { RuleTopic } from "./types.js";
import { viewport } from "./viewport.js";

/**
 * The topics a rule with a `detector` may live in, in docs order: what a page is measured against. The source-only
 * topics (`code`, `imports`: what `lint` and `check` read) are not here, so `explain`, which every detector bundle
 * and the dev audit client import, carries none of their text. `tests/cli/rules.test.ts` fails when a rule with a
 * detector sits outside these topics.
 */
export const MEASURED_TOPICS: readonly RuleTopic[] = [
	targets,
	controls,
	craft,
	layout,
	viewport,
	hidden,
	text,
	color,
	motion,
	states,
	runtime,
	actions,
	surfaces,
	finish,
	components,
];
