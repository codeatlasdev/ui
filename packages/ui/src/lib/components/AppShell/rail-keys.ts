/**
 * Arrow keys, Home and End move focus between the `selector` matches inside `root`, wrapping at the
 * ends (roving focus for the rail dock and its "More" menu). Returns true when the key was handled.
 */
export function roving(e: KeyboardEvent, root: HTMLElement | null, selector: string): boolean {
	if (!root) return false;
	const list = Array.from(root.querySelectorAll<HTMLElement>(selector));
	const at = list.indexOf(document.activeElement as HTMLElement);
	if (at < 0) return false;
	const last = list.length - 1;
	const next =
		e.key === "ArrowDown"
			? (at + 1) % list.length
			: e.key === "ArrowUp"
				? (at + last) % list.length
				: e.key === "Home"
					? 0
					: e.key === "End"
						? last
						: -1;
	if (next < 0) return false;
	e.preventDefault();
	list[next].focus();
	return true;
}
