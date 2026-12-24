import { daysBetween, TODAY } from "../format";

export interface Invoice {
	no: string;
	cafe: string;
	amount: number;
	issued: string;
	due: string;
	paid?: string;
}

/** Terms are 14 days from the day the beans ship. */
export const invoices: Invoice[] = [
	{ no: "2029", cafe: "fern", amount: 210, issued: "2026-12-02", due: "2026-12-16" },
	{ no: "2039", cafe: "tidal", amount: 366, issued: "2026-12-04", due: "2026-12-18" },
	{ no: "2033", cafe: "fern", amount: 210, issued: "2026-12-09", due: "2026-12-23" },
	{ no: "2036", cafe: "orla", amount: 350, issued: "2026-12-15", due: "2026-12-29" },
	{ no: "2044", cafe: "gable", amount: 168, issued: "2026-12-17", due: "2026-12-31" },
	{ no: "2037", cafe: "press", amount: 312, issued: "2026-12-18", due: "2027-01-01" },
	{ no: "2038", cafe: "lantern", amount: 332, issued: "2026-12-18", due: "2027-01-01" },
	{ no: "2040", cafe: "northbound", amount: 452, issued: "2026-12-21", due: "2027-01-04" },
	{ no: "2042", cafe: "millrace", amount: 252, issued: "2026-12-21", due: "2027-01-04" },
	{
		no: "2031",
		cafe: "juniper",
		amount: 468,
		issued: "2026-12-09",
		due: "2026-12-23",
		paid: "2026-12-23",
	},
	{
		no: "2027",
		cafe: "kiln",
		amount: 232,
		issued: "2026-12-03",
		due: "2026-12-17",
		paid: "2026-12-22",
	},
	{
		no: "2025",
		cafe: "press",
		amount: 312,
		issued: "2026-12-03",
		due: "2026-12-17",
		paid: "2026-12-17",
	},
	{
		no: "2022",
		cafe: "millrace",
		amount: 252,
		issued: "2026-12-04",
		due: "2026-12-18",
		paid: "2026-12-18",
	},
];

export const overdueDays = (i: Invoice) => (i.paid ? 0 : Math.max(0, daysBetween(i.due, TODAY)));
export const total = (list: Invoice[]) => list.reduce((sum, i) => sum + i.amount, 0);
export const openInvoices = invoices.filter((i) => !i.paid);
export const overdueInvoices = openInvoices.filter((i) => overdueDays(i) > 0);
