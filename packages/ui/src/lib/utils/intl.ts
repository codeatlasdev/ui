/** Building an `Intl` formatter costs far more than using one: each is made once per locale and options. */
const formats = new Map<string, unknown>();

export function cached<F>(
	Kind: new (locale: string, options: object) => F,
	locale: string,
	options: object
): F {
	const key = `${Kind.name}${locale}${JSON.stringify(options)}`;
	let hit = formats.get(key) as F | undefined;
	if (!hit) {
		hit = new Kind(locale, options);
		formats.set(key, hit);
	}
	return hit;
}

export const numberFormat = (locale: string, options: Intl.NumberFormatOptions) =>
	cached(Intl.NumberFormat, locale, options);

/** A cached `Intl.DateTimeFormat`: the one place a date formatter is built, `timeZone` goes in `options`. */
export const dateFormatter = (locale: string, options: Intl.DateTimeFormatOptions) =>
	cached(Intl.DateTimeFormat, locale, options);
