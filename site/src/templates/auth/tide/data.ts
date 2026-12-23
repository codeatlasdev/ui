// Maya's December 2026, as of the 23rd. Every figure on both screens is derived from these rows.
export interface Move {
	day: number;
	label: string;
	amount: number;
	kind: "income" | "rent" | "groceries" | "travel" | "phone";
}

export const TODAY = 23;
export const DAYS = 31;
const OPENING = 2140;

const MOVES: Move[] = [
	{ day: 1, label: "Salary, Northwind Studio", amount: 3850, kind: "income" },
	{ day: 2, label: "Rent", amount: -1450, kind: "rent" },
	{ day: 5, label: "Groceries", amount: -186.4, kind: "groceries" },
	{ day: 8, label: "Phone", amount: -32, kind: "phone" },
	{ day: 12, label: "Jonas Weber", amount: 420, kind: "income" },
	{ day: 14, label: "Train pass", amount: -96, kind: "travel" },
	{ day: 16, label: "Groceries", amount: -214.9, kind: "groceries" },
	{ day: 19, label: "Flights to Lisbon", amount: -388, kind: "travel" },
	{ day: 22, label: "Groceries", amount: -245.1, kind: "groceries" },
];

export const SCHEDULED = [
	{ id: "power", label: "Electricity", date: "2026-12-28", amount: 74.2 },
	{ id: "rent", label: "Rent", date: "2027-01-02", amount: 1450 },
	{ id: "phone", label: "Phone", date: "2027-01-08", amount: 32 },
] as const;

const sum = (rows: Move[]) => Math.round(rows.reduce((t, m) => t + m.amount, 0) * 100) / 100;

export const MONEY_IN = sum(MOVES.filter((m) => m.amount > 0));
export const MONEY_OUT = -sum(MOVES.filter((m) => m.amount < 0));
export const BALANCE = Math.round((OPENING + MONEY_IN - MONEY_OUT) * 100) / 100;

const spent = (kind: Move["kind"]) => -sum(MOVES.filter((m) => m.kind === kind));
export const SPENDING = [
	{ label: "Rent", value: spent("rent") },
	{ label: "Groceries", value: spent("groceries") },
	{ label: "Travel", value: spent("travel") },
	{ label: "Phone", value: spent("phone") },
];

/** The opening balance, the balance at the end of each day up to today, then the scheduled bills until the 31st. */
export const LEVELS = Array.from({ length: DAYS + 1 }, (_, day) => {
	if (day <= TODAY) return OPENING + sum(MOVES.filter((m) => m.day <= day));
	return BALANCE - (day >= 28 ? SCHEDULED[0].amount : 0);
});
