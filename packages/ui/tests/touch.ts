import { cdp } from "vitest/browser";

type TouchType = "touchStart" | "touchMove" | "touchEnd" | "touchCancel";

interface Point {
	x: number;
	y: number;
}

/**
 * A real one-finger drag through CDP: `touchStart`, `steps` `touchMove`s along the line, then `touchEnd`
 * (or `touchCancel` with `cancel`). The browser turns them into pointer events with `pointerType: "touch"`.
 */
export async function touchDrag(from: Point, to: Point, { steps = 8, cancel = false } = {}) {
	await touchPath([from, to], { steps, cancel });
}

/** Like `touchDrag`, through every point in turn (a finger that starts sideways and veers down). */
export async function touchPath(points: Point[], { steps = 8, cancel = false } = {}) {
	const send = (type: TouchType, touchPoints: Point[]) =>
		cdp().send("Input.dispatchTouchEvent", { type, touchPoints });
	await send("touchStart", [points[0]]);
	for (let leg = 1; leg < points.length; leg++) {
		const a = points[leg - 1];
		const b = points[leg];
		for (let i = 1; i <= steps; i++) {
			const k = i / steps;
			await send("touchMove", [{ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }]);
		}
	}
	await send(cancel ? "touchCancel" : "touchEnd", []);
}
