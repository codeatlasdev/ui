/** Torra's clock and its number formats. Fixed day and locale, so the server and the browser write the same words. */
export const TODAY = "2026-09-22";

const DAY_MS = 86_400_000;
const money = new Intl.NumberFormat("en-US", {
	style: "currency",
	currency: "USD",
	maximumFractionDigits: 0,
});
const short = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "short", timeZone: "UTC" });
const long = new Intl.DateTimeFormat("en-US", {
	weekday: "long",
	day: "numeric",
	month: "long",
	timeZone: "UTC",
});

export const usd = (value: number) => money.format(value);
export const shortDay = (iso: string) => short.format(new Date(iso));
export const longDay = (iso: string) => long.format(new Date(iso));
export const daysBetween = (from: string, to: string) =>
	Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
export const addDays = (iso: string, days: number) =>
	new Date(Date.parse(iso) + days * DAY_MS).toISOString().slice(0, 10);
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
