import type { Customer, Line, Order, ProductKind } from "./types";

const CATALOG: Record<ProductKind, [string, number]> = {
	pannier: ["Harbour pannier, 22 L", 129],
	rolltop: ["Commuter roll top, 28 L", 148],
	handlebar: ["Handlebar roll", 64],
	toptube: ["Top tube bag", 38],
	tote: ["Field tote", 72],
	buckle: ["Spare buckle set", 9],
};

const line = (kind: ProductKind, qty = 1): Line => ({
	kind,
	qty,
	name: CATALOG[kind][0],
	price: CATALOG[kind][1],
});

export const subtotal = (o: Order) => o.lines.reduce((sum, l) => sum + l.qty * l.price, 0);
export const total = (o: Order) => subtotal(o) + o.shipping;

/** Shipping is free from $150. */
function order(
	id: string,
	date: string,
	step: Order["step"],
	stepNote: string,
	lines: Line[]
): Order {
	const o = { id, date, step, stepNote, lines, shipping: 0 };
	o.shipping = subtotal(o) >= 150 ? 0 : 8;
	return o;
}

function customer(
	name: string,
	email: string,
	city: string,
	since: string,
	orders: Order[]
): Customer {
	return { name, email, city, since, orders };
}

export const customers: Record<string, Customer> = Object.fromEntries(
	[
		customer("Priya Raman", "priya.raman@fastmail.com", "Leeds", "March 2025", [
			order("NB-4182", "8 Dec", 3, "Delivered 12 Dec", [line("pannier", 2)]),
			order("NB-3511", "2 Mar 2025", 3, "Delivered", [line("toptube"), line("tote")]),
		]),
		customer("Marcus Oyelaran", "marcus.o@proton.me", "Bristol", "December 2026", [
			order("NB-4231", "22 Dec", 1, "Packed, leaves today at 17:00", [
				line("rolltop"),
				line("toptube"),
			]),
		]),
		customer("Sofia Lindqvist", "sofia@lindqvist.se", "Uppsala", "May 2025", [
			order("NB-3907", "14 Sep", 3, "Delivered 19 Sep", [line("rolltop")]),
		]),
		customer("Daniel Kowalczyk-Featherstonehaugh", "daniel.kf@hey.com", "Manchester", "June 2026", [
			order("NB-4206", "16 Dec", 3, "Courier marked it delivered at 11:02", [
				line("handlebar"),
				line("buckle", 2),
			]),
		]),
		customer("Hana Sato", "hana.sato@gmail.com", "London", "October 2025", [
			order("NB-4170", "5 Dec", 3, "Delivered 9 Dec", [line("tote")]),
			order("NB-3720", "11 Jun", 3, "Delivered", [line("handlebar"), line("toptube")]),
		]),
		customer("Luis Ferreira", "luis@ferreira.pt", "Porto", "December 2026", [
			order("NB-4219", "19 Dec", 2, "Shipped, due 28 Dec", [line("pannier"), line("handlebar")]),
		]),
		customer("Amara Okafor", "amara.okafor@outlook.com", "Glasgow", "November 2026", [
			order("NB-4098", "21 Nov", 3, "Delivered 25 Nov", [line("tote"), line("toptube")]),
		]),
	].map((c) => [c.name, c])
);
