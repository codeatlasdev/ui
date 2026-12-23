import { accounts } from "./accounts";
import type { CoffeeId } from "./coffees";
import { SOLD } from "./sold";

/** Kilos per month, April to September. September runs to the 22nd. */
export type Months = [number, number, number, number, number, number];
export const MONTHS = ["Apr", "May", "Jun", "Jul", "Aug", "Sep"];
export const MONTH_NAMES = ["April", "May", "June", "July", "August", "September"];

export interface Cafe {
	id: string;
	name: string;
	area: string;
	contact: string;
	title: string;
	email: string;
	/** Days between orders. */
	every: number;
	/** What one usual order holds, in kilos. */
	usual: [CoffeeId, number][];
	lastOrder: string;
	since: string;
	sold: Partial<Record<CoffeeId, Months>>;
}

export const cafes: Cafe[] = accounts.map((account) => ({
	...account,
	sold: SOLD[account.id] ?? {},
}));

/** Every id in the data exists in the list. */
export const cafe = (id: string) => cafes.find((c) => c.id === id) as Cafe;
