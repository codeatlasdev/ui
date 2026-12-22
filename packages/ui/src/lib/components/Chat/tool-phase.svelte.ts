// ─── What a tool call is doing now: shared by ToolCallCard and ToolTrace ────────────────────────────
import { type ToolPart, type ToolState, toolState } from "./chat.js";

export type ErrorFrom = (output: unknown) => string | null | undefined;

/** The state of `part`, with a failure reported inside a successful output read as an error. */
export function reportedState(part: ToolPart, errorFrom?: ErrorFrom) {
	const base = toolState(part.state);
	const reported = base === "done" ? (errorFrom?.(part.output) ?? null) : null;
	return { phase: (reported ? "error" : base) as ToolState, reported };
}

/** How long a call took, in the locale. */
export function toolDuration(ms: number, locale: string): string {
	const unit = (value: number, name: string, digits = 0) =>
		new Intl.NumberFormat(locale, {
			style: "unit",
			unit: name,
			unitDisplay: "narrow",
			maximumFractionDigits: digits,
		}).format(value);
	if (ms < 1000) return unit(Math.round(ms), "millisecond");
	const s = Math.round(ms / 100) / 10;
	if (s < 60) return unit(s, "second", 1);
	const whole = Math.round(s);
	const rest = whole % 60;
	const minutes = unit(Math.floor(whole / 60), "minute");
	return rest ? `${minutes} ${unit(rest, "second")}` : minutes;
}

/**
 * The phase of the call `part()` returns. A `pending` or `running` one becomes an error after `timeoutMs`
 * (`0` never). `step` restarts the clock when the call shown changes. Call at component init.
 */
export function useToolPhase(
	part: () => ToolPart,
	errorFrom: () => ErrorFrom | undefined,
	timeoutMs: () => number,
	step: () => unknown = () => 0
) {
	const own = $derived(reportedState(part(), errorFrom()));
	const live = $derived(own.phase === "pending" || own.phase === "running");
	let expired = $state(false);

	$effect(() => {
		step();
		expired = false;
		const ms = timeoutMs();
		if (!live || ms <= 0) return;
		const timer = setTimeout(() => (expired = true), ms);
		return () => clearTimeout(timer);
	});

	return {
		get phase(): ToolState {
			return expired ? "error" : own.phase;
		},
		get expired() {
			return expired;
		},
		get reported() {
			return own.reported;
		},
	};
}
