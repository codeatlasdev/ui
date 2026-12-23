import { type Cafe, cafes, type Months } from "./cafes";
import { type CoffeeId, coffee, coffees } from "./coffees";

const add = (a: Months, b: Months) => a.map((v, i) => v + b[i]) as Months;
const zero = (): Months => [0, 0, 0, 0, 0, 0];

/** Kilos of one coffee per month, summed over the cafes. */
export const coffeeMonths = (id: CoffeeId) =>
	cafes.reduce((sum, c) => add(sum, c.sold[id] ?? zero()), zero());
/** Kilos one cafe took per month. */
export const cafeMonths = (c: Cafe) => Object.values(c.sold).reduce(add, zero());

const SEP = 5;
export const septemberKg = coffees.reduce((sum, c) => sum + coffeeMonths(c.id)[SEP], 0);
export const septemberSales = coffees.reduce(
	(sum, c) => sum + coffeeMonths(c.id)[SEP] * coffee(c.id).price,
	0
);
