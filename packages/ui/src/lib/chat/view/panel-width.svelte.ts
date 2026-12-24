// The width of the result panel (remembered), and focus back to what opened it. Call at component init.
import { tick } from "svelte";

const PANEL_MIN = 320;
const CHAT_MIN = 360;
const KEY = "ca-agent-chat-panel";

export function usePanelWidth(open: () => boolean, total: () => number) {
	let width = $state(480);
	const shown = $derived(open());
	$effect(() => {
		if (!shown) return;
		const opener = document.activeElement as HTMLElement | null;
		try {
			const saved = Number(localStorage.getItem(KEY));
			if (saved >= PANEL_MIN) width = saved;
		} catch {
			// Storage refused: the default width.
		}
		return () => void tick().then(() => opener?.isConnected && opener.focus());
	});
	function resize(next: number) {
		width = Math.max(PANEL_MIN, Math.min(next, (total() || Number.POSITIVE_INFINITY) - CHAT_MIN));
		try {
			localStorage.setItem(KEY, String(width));
		} catch {
			// Nothing is remembered.
		}
	}
	return {
		min: PANEL_MIN,
		get width() {
			return width;
		},
		resize,
		drag(e: PointerEvent) {
			const from = width;
			const x = e.clientX;
			const handle = e.currentTarget as HTMLElement;
			const sign = getComputedStyle(handle).direction === "rtl" ? -1 : 1;
			const move = (m: PointerEvent) => resize(from + (x - m.clientX) * sign);
			handle.setPointerCapture(e.pointerId);
			handle.addEventListener("pointermove", move);
			handle.addEventListener(
				"lostpointercapture",
				() => handle.removeEventListener("pointermove", move),
				{ once: true }
			);
		},
	};
}
