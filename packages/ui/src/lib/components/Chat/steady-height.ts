/**
 * Chrome lays a `field-sizing` field out twice as it grows, and the smaller size in between scrolled the messages above
 * it by a line. The field keeps its height from the key press until the text is in.
 */
export function steadyHeight(field: HTMLTextAreaElement): () => void {
	const events = new AbortController();
	const set = (height: string) => () => field.style.setProperty("min-block-size", height);
	const { signal } = events;
	field.addEventListener("beforeinput", () => set(`${field.offsetHeight}px`)(), { signal });
	field.addEventListener("input", set(""), { signal });
	return () => events.abort();
}
