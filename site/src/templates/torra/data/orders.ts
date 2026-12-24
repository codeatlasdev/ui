import { coffee, type CoffeeId } from "./coffees";

export interface Order {
	no: number;
	cafe: string;
	ships: string;
	lines: [CoffeeId, number][];
}

/** Open orders of the week, the next to leave first. */
export const orders: Order[] = [
	{
		no: 1048,
		cafe: "juniper",
		ships: "2026-12-23",
		lines: [
			["serra", 10],
			["yirga", 8],
		],
	},
	{ no: 1049, cafe: "press", ships: "2026-12-24", lines: [["huila", 12]] },
	{
		no: 1050,
		cafe: "lantern",
		ships: "2026-12-24",
		lines: [
			["serra", 8],
			["huila", 6],
		],
	},
	{
		no: 1051,
		cafe: "northbound",
		ships: "2026-12-28",
		lines: [
			["yirga", 8],
			["kirinyaga", 6],
		],
	},
	{ no: 1052, cafe: "millrace", ships: "2026-12-28", lines: [["espresso", 12]] },
	{
		no: 1053,
		cafe: "tidal",
		ships: "2026-12-28",
		lines: [
			["antigua", 8],
			["sumatra", 6],
		],
	},
];

export const orderedKg = (id: CoffeeId) =>
	orders.reduce((sum, o) => sum + o.lines.reduce((s, [c, kg]) => s + (c === id ? kg : 0), 0), 0);
export const orderKg = (o: Order) => o.lines.reduce((sum, [, kg]) => sum + kg, 0);
export const orderValue = (lines: [CoffeeId, number][]) =>
	lines.reduce((sum, [id, kg]) => sum + coffee(id).price * kg, 0);

export interface Batch {
	at: string;
	coffee: CoffeeId;
	done: boolean;
}

export const batches: Batch[] = [
	{ at: "07:30", coffee: "espresso", done: true },
	{ at: "10:00", coffee: "huila", done: false },
	{ at: "11:30", coffee: "yirga", done: false },
];
