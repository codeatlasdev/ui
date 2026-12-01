/** The page runs as an installed app (a PWA window, an iOS home-screen app), with no browser chrome of its own. */
export function isStandalone(): boolean {
	return (
		typeof window !== "undefined" &&
		(matchMedia("(display-mode: standalone)").matches ||
			(navigator as Navigator & { standalone?: boolean }).standalone === true)
	);
}
