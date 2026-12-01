import { centsToDisplay, type MoneyOptions } from "../forms/money.js";
import { useLocale } from "../i18n/index.js";
import type { Cents } from "../utils/money.js";

/**
 * Formats the amounts a commerce block shows. Same rule as `MoneyInput`: BRL in `pt-BR` unless a currency
 * is given, then the active locale decides separators and symbol; `locale` always wins. Display only.
 * Call it during component setup.
 */
export function useMoney(options: () => MoneyOptions): (cents: Cents) => string {
	const active = useLocale();
	return (cents) => {
		const { currency, locale } = options();
		return centsToDisplay(Number(cents), {
			currency: currency ?? "BRL",
			locale: locale ?? (currency ? active() : "pt-BR"),
		});
	};
}
