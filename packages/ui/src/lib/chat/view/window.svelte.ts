// AgentWindow state: where the window is (remembered) across reloads.
import type { FloatingRect } from "../../components/FloatingWindow/rect.js";

interface Saved {
	rect?: FloatingRect;
	docked: "left" | "right" | null;
	expanded: boolean;
}

function read(key: string | undefined): Saved | null {
	if (!key || typeof localStorage === "undefined") return null;
	try {
		return JSON.parse(localStorage.getItem(key) ?? "null") as Saved | null;
	} catch {
		return null;
	}
}

/** Call at component init. */
export function useWindowPlace(start: "window" | "docked" | "expanded", key: string | undefined) {
	const saved = read(key);
	const expanded = saved ? saved.expanded : start === "expanded";
	let rect = $state(saved?.rect);
	let docked = $state(saved ? saved.docked : start === "docked" ? ("right" as const) : null);
	let windowMode = $state<"window" | "expanded" | "minimized">(expanded ? "expanded" : "window");
	$effect(() => {
		const value = JSON.stringify({ rect, docked, expanded: windowMode === "expanded" });
		if (!key) return;
		try {
			localStorage.setItem(key, value);
		} catch {
			// Storage refused: nothing is remembered.
		}
	});
	return {
		get rect() {
			return rect;
		},
		set rect(next) {
			rect = next;
		},
		get docked() {
			return docked;
		},
		set docked(next) {
			docked = next;
		},
		get windowMode() {
			return windowMode;
		},
		set windowMode(next) {
			windowMode = next;
		},
		get mode() {
			return windowMode === "expanded" ? "expanded" : docked ? "docked" : "window";
		},
	};
}
