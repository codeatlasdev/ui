import type { Months } from "./cafes";
import type { CoffeeId } from "./coffees";

/** Kilos each cafe took of each coffee, per month. */
export const SOLD: Record<string, Partial<Record<CoffeeId, Months>>> = {
	fern: { espresso: [44, 42, 42, 40, 30, 20] },
	juniper: { serra: [40, 40, 42, 44, 42, 30], yirga: [20, 22, 24, 28, 32, 24] },
	lantern: { serra: [16, 16, 16, 18, 16, 16], huila: [10, 12, 12, 12, 12, 12] },
	gable: { espresso: [40, 40, 36, 30, 24, 24] },
	northbound: { yirga: [16, 20, 24, 30, 34, 24], kirinyaga: [12, 12, 16, 18, 22, 18] },
	orla: { espresso: [20, 20, 20, 20, 20, 10], decaf: [8, 8, 10, 10, 12, 5] },
	press: { huila: [36, 40, 44, 48, 52, 36] },
	tidal: { antigua: [16, 16, 16, 16, 16, 16], sumatra: [14, 12, 12, 12, 10, 12] },
	millrace: { espresso: [48, 48, 48, 46, 48, 36] },
	kiln: { yirga: [0, 0, 0, 0, 0, 8], antigua: [0, 0, 0, 0, 0, 8] },
};
