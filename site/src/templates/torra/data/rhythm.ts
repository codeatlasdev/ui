import { addDays, daysBetween, TODAY } from "../format";
import type { Cafe } from "./cafes";

export type CafeState = "late" | "new" | "steady";

export const dueOn = (c: Cafe) => addDays(c.lastOrder, c.every);
export const daysLate = (c: Cafe) => Math.max(0, daysBetween(dueOn(c), TODAY));
export const cafeState = (c: Cafe, alertAfter = 3): CafeState =>
	daysLate(c) >= alertAfter ? "late" : c.since === "Sep 2026" ? "new" : "steady";
export const usualKg = (c: Cafe) => c.usual.reduce((sum, [, kg]) => sum + kg, 0);
