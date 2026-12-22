// The board's own scrolling by hand: a mouse drag of the empty background pans it, and the wheel goes sideways
// (`wheelPan`). Attached to the board element.
export const boardPan = (wheelPan: () => "native" | "horizontal") => (node: HTMLElement) => {
	let id = -1;
	let startX = 0;
	let startLeft = 0;
	const onDown = (e: PointerEvent) => {
		if (e.pointerType !== "mouse" || e.button !== 0) return;
		// Only the empty background pans (the board itself, never a column, card or control).
		if (e.target !== node) return;
		id = e.pointerId;
		startX = e.clientX;
		startLeft = node.scrollLeft;
		node.setAttribute("data-panning", "");
	};
	const onMove = (e: PointerEvent) => {
		if (e.pointerId !== id) return;
		node.scrollLeft = startLeft - (e.clientX - startX);
	};
	const onUp = (e: PointerEvent) => {
		if (e.pointerId !== id) return;
		id = -1;
		node.removeAttribute("data-panning");
	};
	// `wheelPan="horizontal"`: a vertical wheel over the gaps scrolls the board sideways; trackpad deltaX and
	// wheels over a column list (which scrolls itself) stay native. `native` leaves only Shift+wheel to us. The target is decided on the first tick of a
	// gesture and held until the wheel rests (160 ms between event.timeStamp values, not between handler runs: a main
	// thread busy for longer delivers the queued ticks late but stamped close together, #1412): the board
	// slides under a still cursor, and re-deciding per event handed the rest of the gesture to the list now under it (#1049).
	// Shift+wheel is always sideways, over a list too.
	let lock: "board" | "native" | null = null;
	let lastTick = -Infinity;
	const onWheel = (e: WheelEvent) => {
		if (e.ctrlKey) return;
		if (e.timeStamp - lastTick > 160) lock = null;
		lastTick = e.timeStamp;
		const vertical = Math.abs(e.deltaY) > Math.abs(e.deltaX);
		if (lock === null) {
			const inList = (e.target as Element).closest(".ca-kanban__list");
			const listScrolls = !!inList && inList.scrollHeight > inList.clientHeight;
			lock =
				vertical && (e.shiftKey || (wheelPan() === "horizontal" && !listScrolls))
					? "board"
					: "native";
		}
		if (lock !== "board" || !vertical || node.scrollWidth <= node.clientWidth) return;
		e.preventDefault();
		node.scrollLeft += e.deltaY;
	};
	node.addEventListener("pointerdown", onDown);
	document.addEventListener("pointermove", onMove);
	document.addEventListener("pointerup", onUp);
	document.addEventListener("pointercancel", onUp);
	node.addEventListener("wheel", onWheel, { passive: false });
	return () => {
		node.removeEventListener("pointerdown", onDown);
		document.removeEventListener("pointermove", onMove);
		document.removeEventListener("pointerup", onUp);
		document.removeEventListener("pointercancel", onUp);
		node.removeEventListener("wheel", onWheel);
	};
};
