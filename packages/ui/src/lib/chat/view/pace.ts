/** At least this many characters a second. */
const RATE = 70;
/** Never further behind than this, in seconds. */
const LAG = 0.32;

/** How much of `full` shows `dt` seconds after `shown` characters did: cut on a word boundary. */
export function nextShown(full: string, shown: number, dt: number): number {
	const backlog = full.length - shown;
	if (backlog <= 0) return full.length;
	const to = shown + Math.max(RATE * dt, (backlog * dt) / LAG);
	const space = full.slice(Math.floor(to)).search(/\s/);
	return space < 0 ? full.length : Math.floor(to) + space;
}
