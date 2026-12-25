/**
 * Typed URL search params for screen state (#1020): filter, search, sort, tab, page, open item.
 * Pure functions, no router: the URL is the source of truth, a value equal to its default is left
 * out of the URL (short links), an invalid one reads as the default, and params of other owners are
 * never touched.
 */
export interface UrlParam<T> {
	/** The search param's name. */
	key: string;
	/** Value when the param is absent or invalid; never written to the URL. */
	fallback: T;
	/** A change to this param replaces the history entry instead of adding one (typing in a search). */
	replace: boolean;
	parse(raw: string | null): T;
	/** `null` leaves the param out of the URL. */
	serialize(value: T): string | null;
}

export type UrlSchema = Record<string, UrlParam<unknown>>;
export type UrlValues<S extends UrlSchema> = {
	[K in keyof S]: S[K] extends UrlParam<infer T> ? T : never;
};

interface Options {
	/** Replace the history entry on change instead of adding one. Default false (true for `text`). */
	replace?: boolean;
}

const same = (a: unknown, b: unknown) =>
	Array.isArray(a) && Array.isArray(b)
		? a.length === b.length && a.every((x, i) => x === b[i])
		: a === b;

function param<T>(
	key: string,
	fallback: T,
	parse: (raw: string) => T | undefined,
	serialize: (v: T) => string,
	replace = false
): UrlParam<T> {
	return {
		key,
		fallback,
		replace,
		parse: (raw) => (raw === null ? fallback : (parse(raw) ?? fallback)),
		serialize: (v) => (same(v, fallback) ? null : serialize(v)),
	};
}

/** Typed params. `urlParam.choice("f", ["all", "mine"], "all")`. */
export const urlParam = {
	/** Free text (a search). Replaces the history entry by default, so typing never fills it. */
	text: (key: string, fallback = "", opts: Options = {}) =>
		param<string>(
			key,
			fallback,
			(r) => r,
			(v) => v,
			opts.replace ?? true
		),
	/** One of a closed list; anything else reads as `fallback`. */
	choice: <const C extends readonly string[]>(
		key: string,
		options: C,
		fallback: C[number],
		opts: Options = {}
	) =>
		param<C[number]>(
			key,
			fallback,
			(r) => (options.includes(r) ? r : undefined),
			(v) => v,
			opts.replace
		),
	/** An integer (a page), optionally clamped to `min`/`max`; a non-integer reads as `fallback`. */
	int: (key: string, fallback: number, opts: Options & { min?: number; max?: number } = {}) =>
		param<number>(
			key,
			fallback,
			(r) => {
				if (!/^-?\d+$/.test(r)) return undefined;
				let n = Number(r);
				if (opts.min !== undefined) n = Math.max(opts.min, n);
				if (opts.max !== undefined) n = Math.min(opts.max, n);
				return n;
			},
			String,
			opts.replace
		),
	/** On when present (`?hidden=1`), off when absent. */
	flag: (key: string, opts: Options = {}) =>
		param<boolean>(
			key,
			false,
			(r) => r !== "0" && r !== "false",
			() => "1",
			opts.replace
		),
	/** An id or nothing (the item open in a drawer). */
	optional: (key: string, opts: Options = {}) =>
		param<string | null>(
			key,
			null,
			(r) => r || null,
			(v) => v ?? "",
			opts.replace
		),
	/** A comma-separated list (several filters); a comma in an item is `%2C`. Empty items are dropped. */
	list: (key: string, opts: Options = {}) =>
		param<string[]>(
			key,
			[],
			(r) => (r.match(/[^,]+/g) ?? []).map((x) => x.replaceAll("%2C", ",").replaceAll("%25", "%")),
			(v) => v.map((x) => String(x ?? "").replace(/,|%(?=2C|25)/g, encodeURIComponent)).join(","),
			opts.replace
		),
	/** A calendar day, `YYYY-MM-DD`; anything else reads as `fallback`. */
	date: (key: string, fallback: string | null = null, opts: Options = {}) =>
		param<string | null>(
			key,
			fallback,
			(r) =>
				/^\d{4}-\d{2}-\d{2}$/.test(r) && !Number.isNaN(Date.parse(`${r}T00:00:00Z`))
					? r
					: undefined,
			(v) => v ?? "",
			opts.replace
		),
};

/** The schema's values as the URL says (absent or invalid: the default). */
export function readUrlState<S extends UrlSchema>(
	schema: S,
	params: URLSearchParams
): UrlValues<S> {
	const out: Record<string, unknown> = {};
	for (const [name, p] of Object.entries(schema)) out[name] = p.parse(params.get(p.key));
	return out as UrlValues<S>;
}

/**
 * The params after `patch`, every other param kept as it was. `changed` is false when nothing moved;
 * `replace` is true when every changed param asks to replace the history entry.
 */
export function writeUrlState<S extends UrlSchema>(
	schema: S,
	params: URLSearchParams,
	patch: Partial<UrlValues<S>>
): { params: URLSearchParams; changed: boolean; replace: boolean } {
	const next = new URLSearchParams(params);
	let changed = false;
	let replace = true;
	for (const [name, value] of Object.entries(patch)) {
		const p = schema[name];
		if (!p) continue;
		const raw = p.serialize(value);
		if (raw === next.get(p.key)) continue;
		if (raw === null) next.delete(p.key);
		else next.set(p.key, raw);
		changed = true;
		if (!p.replace) replace = false;
	}
	return { params: next, changed, replace: changed && replace };
}
