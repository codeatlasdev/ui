export type TableState = "free" | "seated" | "bill" | "reserved";

export interface Table {
	id: number;
	seats: 2 | 4 | 6;
	/** Centre on the 360 x 470 plan. */
	x: number;
	y: number;
	area: "window" | "room" | "terrace";
	state: TableState;
	party?: string | undefined;
	guests?: number | undefined;
	/** Minutes after midnight when the party sat down. */
	since?: number | undefined;
	/** Booking time for a reserved table. */
	at?: string | undefined;
}

export interface Arrival {
	id: string;
	name: string;
	guests: number;
	time: string;
	table?: number;
	note?: string;
}

/** Service clock: 20:05 on Wednesday 23 December. */
export const NOW = 20 * 60 + 5;

const t = (
	id: number,
	seats: Table["seats"],
	x: number,
	y: number,
	area: Table["area"],
	rest: Partial<Table> = {}
): Table => ({
	id,
	seats,
	x,
	y,
	area,
	state: "free",
	...rest,
});
const sat = (party: string, guests: number, since: number, state: TableState = "seated") => ({
	party,
	guests,
	since,
	state,
});
const held = (party: string, guests: number, at: string) => ({
	party,
	guests,
	at,
	state: "reserved" as const,
});

export const tables = (): Table[] => [
	t(1, 2, 45, 60, "window", sat("Costa", 2, 18 * 60 + 50, "bill")),
	t(2, 2, 45, 135, "window", sat("Walk-in", 2, 19 * 60 + 35)),
	t(3, 2, 45, 210, "window"),
	t(4, 2, 45, 285, "window", held("Novak", 2, "20:30")),
	t(5, 4, 145, 70, "room", sat("Adeyemi", 4, 19 * 60 + 10)),
	t(6, 4, 255, 70, "room"),
	t(7, 6, 200, 170, "room", sat("Brennan", 5, 18 * 60 + 40, "bill")),
	t(8, 4, 145, 270, "room"),
	t(9, 4, 255, 270, "room", held("Haddad", 4, "20:30")),
	t(10, 2, 320, 170, "room", sat("Ito", 2, 19 * 60 + 55)),
	t(11, 4, 80, 410, "terrace"),
	t(12, 6, 190, 410, "terrace", sat("Moreau", 6, 19 * 60 + 25)),
	t(13, 2, 305, 410, "terrace"),
];

export const arrivals = (): Arrival[] => [
	{ id: "a1", name: "Okafor", guests: 4, time: "20:00", note: "Birthday, candle with dessert" },
	{ id: "a2", name: "Lindqvist", guests: 2, time: "20:15" },
	{ id: "a3", name: "Haddad", guests: 4, time: "20:30", table: 9, note: "One high chair" },
	{ id: "a4", name: "Novak", guests: 2, time: "20:30", table: 4 },
	{ id: "a5", name: "Ferreira-Albuquerque", guests: 6, time: "21:00", note: "No shellfish" },
];
