import { toast } from "@codeatlasdev/ui";
import { today, todayKm } from "./data";

export type RunState = "ready" | "running" | "paused" | "done";

/** Where the plan says the runner is after `seconds`. */
export function progress(seconds: number) {
	let left = seconds;
	let km = 0;
	for (const [index, s] of today.entries()) {
		const span = s.km * s.pace;
		if (left < span) return { index, km: km + left / s.pace, left: span - left };
		left -= span;
		km += s.km;
	}
	return { index: today.length - 1, km: todayKm, left: 0 };
}

export function createRun() {
	let state = $state<RunState>("ready");
	let seconds = $state(0);
	$effect(() => {
		if (state !== "running") return;
		const id = setInterval(() => seconds++, 1000);
		return () => clearInterval(id);
	});
	return {
		get state() {
			return state;
		},
		get seconds() {
			return seconds;
		},
		start() {
			state = "running";
		},
		pause() {
			state = "paused";
		},
		finish() {
			state = "done";
			toast.show("Run saved to Wednesday", {
				duration: 8000,
				action: { label: "Undo", onClick: () => (state = "paused") },
			});
		},
		discard() {
			state = "ready";
			seconds = 0;
		},
	};
}

export type Run = ReturnType<typeof createRun>;
