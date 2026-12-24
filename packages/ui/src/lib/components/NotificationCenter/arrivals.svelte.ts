// NotificationCenter's counter: announced like the bell's, with a cue for an unread arrival (never for the first list).
import { onMount, untrack } from "svelte";
import { notificationBell } from "../../i18n/groups/notificationBell.js";
import { useMessages } from "../../i18n/state.svelte.js";
import { announce } from "../../utils/announce.js";
import { cueFor, type SoundProp } from "../../utils/sound-bus.js";
import { emitAfterGesture, unlockOnGesture } from "../../utils/sound-gesture.js";

export function announceArrivals(
	notifications: () => readonly { id: string; read?: boolean; archived?: boolean }[],
	unread: () => number,
	sound: () => SoundProp | undefined
): void {
	const bell = useMessages(notificationBell);
	let lastUnread = untrack(unread);
	const seen = new Set(untrack(notifications).map((n) => n.id));
	$effect(() => {
		const next = unread();
		const list = notifications();
		const fresh = list.filter((n) => !seen.has(n.id) && !n.read && !n.archived);
		for (const n of list) seen.add(n.id);
		untrack(() => {
			if (next !== lastUnread) announce(bell().notificationBell.label(next));
			lastUnread = next;
			const cue = fresh.length ? cueFor(sound(), "notify") : undefined;
			if (cue) emitAfterGesture(cue);
		});
	});
	onMount(() => {
		if (sound()) unlockOnGesture();
	});
}
