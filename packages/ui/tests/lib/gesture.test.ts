import { describe, expect, it } from "bun:test";
import { commits, createVelocity } from "../../src/lib/primitives/gesture.js";

// The one release verdict and the one speed reading behind Sheet, PullToRefresh, swipeAction and edgeSwipeBack.
describe("commits", () => {
	it("commits at the threshold and past it, not short of it", () => {
		expect(commits(80, 80)).toBe(true);
		expect(commits(200, 80)).toBe(true);
		expect(commits(79, 80)).toBe(false);
	});

	it("a flick faster than minVelocity commits a short drag", () => {
		expect(commits(10, 80, 0.6, 0.5)).toBe(true);
		expect(commits(10, 80, 0.5, 0.5)).toBe(false);
		expect(commits(10, 80, 9)).toBe(false);
	});

	it("a drag that came back to where it started never commits", () => {
		expect(commits(0, 0)).toBe(false);
		expect(commits(-30, 80, 5, 0.5)).toBe(false);
	});
});

describe("createVelocity", () => {
	it("reads the last segment per axis in px/ms", () => {
		const v = createVelocity();
		v.reset(0, 0, 0);
		v.push(10, 40, 10);
		v.push(10, 100, 20);
		expect(v.x).toBe(0);
		expect(v.y).toBe(6);
	});

	it("keeps the previous speed when two events share a timestamp, and reset zeroes it", () => {
		const v = createVelocity();
		v.reset(0, 0, 0);
		v.push(0, 50, 10);
		v.push(0, 80, 10);
		expect(v.y).toBe(5);
		v.reset(0, 0, 100);
		expect(v.y).toBe(0);
	});
});
