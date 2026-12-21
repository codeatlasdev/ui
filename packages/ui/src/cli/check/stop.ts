/**
 * How many times in a row a stop hook has sent the agent back (#1596). Each agent has its own loop guard (Claude Code
 * and Copilot 8, Cursor 5, see `STOP_CEILING`), but the findings are the agent's to fix only so long: after
 * `STOP_ROUNDS` the hook lets it finish and lists what is left.
 *
 * The agent tells the hook whether this stop already continued once (`stop_hook_active`; Cursor sends `loop_count`),
 * and nothing more, so the count itself is kept in `.codeatlas/check-stop.json`. A stop that did not continue is the
 * first of a new turn: the count restarts. An agent that sends neither field is judged by the clock instead:
 * a stop within ten minutes of the last one continues it.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { STOP_ROUNDS } from "./emit.ts";

export const STOP_STATE_FILE = ".codeatlas/check-stop.json";

/** The part of the hook's stdin this reads. */
export interface StopInput {
	stop_hook_active?: boolean;
	loop_count?: number;
}

export interface StopState {
	rounds: number;
	/** Epoch milliseconds of the last block. */
	at: number;
}

/** Without `stop_hook_active` or `loop_count`, a stop this soon after the last one is its continuation. */
export const STOP_WINDOW_MS = 10 * 60 * 1000;

/** Which stop in a row this is: 1 when it starts a turn, the stored count plus one when it continues one. */
export function nextRound(input: StopInput | null, state: StopState | null, now: number): number {
	const known =
		typeof input?.stop_hook_active === "boolean" || typeof input?.loop_count === "number";
	const continued = known
		? input?.stop_hook_active === true || (input?.loop_count ?? 0) > 0
		: state !== null && now - state.at < STOP_WINDOW_MS;
	if (!continued) return 1;
	// Continued but no count on disk (the file was removed, or this agent was started mid-turn): no rounds are left.
	return (state?.rounds ?? STOP_ROUNDS) + 1;
}

export function readStop(cwd: string): StopState | null {
	try {
		const s = JSON.parse(readFileSync(join(cwd, STOP_STATE_FILE), "utf8"));
		return Number.isInteger(s?.rounds) && Number.isFinite(s?.at) ? (s as StopState) : null;
	} catch {
		return null;
	}
}

export function writeStop(cwd: string, state: StopState): void {
	try {
		const file = join(cwd, STOP_STATE_FILE);
		mkdirSync(dirname(file), { recursive: true });
		writeFileSync(file, `${JSON.stringify(state)}\n`);
	} catch {
		// A directory the hook cannot write to: the agent's own loop guard is the cap.
	}
}

export const clearStop = (cwd: string): void => rmSync(join(cwd, STOP_STATE_FILE), { force: true });

/** The hook input of a `-stop` target (JSON on stdin); null when there is none or it is not JSON. */
export async function stopInput(read?: () => Promise<string>): Promise<StopInput | null> {
	try {
		const parsed = JSON.parse((await read?.()) ?? "");
		return parsed && typeof parsed === "object" ? parsed : null;
	} catch {
		return null;
	}
}
