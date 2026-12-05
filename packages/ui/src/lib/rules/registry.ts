import { code } from "./code.js";
import { components } from "./components.js";
import { controls } from "./controls.js";
import { finish } from "./finish.js";
import { layout } from "./layout.js";
import { motion, states } from "./motion.js";
import { actions, surfaces } from "./overlays.js";
import { color, text } from "./reading.js";
import { targets } from "./targets.js";
import type { RuleTopic } from "./types.js";
import { viewport } from "./viewport.js";

/** The rules, grouped by topic in the order the docs page and `rules.md` show them. */
export const TOPICS: readonly RuleTopic[] = [
	targets,
	controls,
	layout,
	viewport,
	text,
	color,
	motion,
	states,
	actions,
	surfaces,
	finish,
	components,
	code,
];
