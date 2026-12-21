import { reducedMotion } from "../../stores/reduced-motion.svelte.js";

export interface TrickleTiming {
	delay: number;
	trickleMs: number;
	holdMs: number;
	fadeMs: number;
}

const CEILING = 0.94;
const START = 0.08;
/** Each trickle step covers this share of what is left up to the ceiling (the bar slows as it nears it). */
const STEP = 0.25;

/** The clock of a determinate `RouteProgress`: idle, trickle toward 94 %, done at 100 %, hold, fade. */
export class Trickle {
	phase = $state<"idle" | "trickle" | "done" | "fade">("idle");
	value = $state(0);
	#timing: () => TrickleTiming;
	#timers: ReturnType<typeof setTimeout>[] = [];
	#ticker: ReturnType<typeof setInterval> | undefined;

	constructor(timing: () => TrickleTiming) {
		this.#timing = timing;
	}

	clear = (): void => {
		for (const id of this.#timers) clearTimeout(id);
		this.#timers = [];
		clearInterval(this.#ticker);
		this.#ticker = undefined;
	};

	#reset(): void {
		this.phase = "idle";
		this.value = 0;
	}

	begin(): void {
		const { delay, trickleMs } = this.#timing();
		this.clear();
		this.#reset();
		this.#timers.push(
			setTimeout(() => {
				this.phase = "trickle";
				this.value = START;
				this.#ticker = setInterval(() => (this.value += (CEILING - this.value) * STEP), trickleMs);
			}, delay)
		);
	}

	finish(): void {
		const { holdMs, fadeMs } = this.#timing();
		const trickling = this.phase === "trickle";
		this.clear();
		if (!trickling) return this.#reset();
		this.value = 1;
		this.phase = "done";
		this.#timers.push(
			setTimeout(() => {
				// Under reduced motion there is nothing to fade: the bar leaves once the hold is over.
				if (reducedMotion.value || fadeMs <= 0) return this.#reset();
				this.phase = "fade";
				this.#timers.push(setTimeout(() => this.#reset(), fadeMs));
			}, holdMs)
		);
	}
}
