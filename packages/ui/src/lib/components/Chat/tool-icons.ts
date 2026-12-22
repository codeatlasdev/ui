import { Ban, Check, CircleHelp, CircleX, Clock, LoaderCircle } from "@lucide/svelte";

/** The icon of each tool state: a state is never colour alone. */
export const TOOL_ICONS = {
	pending: Clock,
	running: LoaderCircle,
	awaiting_approval: CircleHelp,
	done: Check,
	error: CircleX,
	cancelled: Ban,
} as const;
