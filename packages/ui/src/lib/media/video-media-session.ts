// ─── Lock screen and media keys ────────────────────────────────────────────────

export function setMediaSession({
	title,
	poster,
	play,
	pause,
	time,
	seek,
}: {
	title: string;
	poster?: string;
	play: () => unknown;
	pause: () => unknown;
	time: () => number;
	seek: (seconds: number) => unknown;
}): void {
	const ms = navigator.mediaSession;
	if (!ms) return;
	try {
		ms.metadata = new MediaMetadata({ title, artwork: poster ? [{ src: poster }] : [] });
		ms.setActionHandler("play", () => void play());
		ms.setActionHandler("pause", () => void pause());
		ms.setActionHandler("seekbackward", (d) => void seek(time() - (d.seekOffset ?? 10)));
		ms.setActionHandler("seekforward", (d) => void seek(time() + (d.seekOffset ?? 10)));
		ms.setActionHandler("seekto", (d) => d.seekTime !== undefined && void seek(d.seekTime));
	} catch {
		// An engine without some action: the rest still work.
	}
}
