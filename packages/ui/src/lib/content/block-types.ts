// The types of a block set: the field kinds, the values they hold and the problems they report.

export type Field =
	| { kind: "text"; max?: number; required?: boolean; label?: string }
	| { kind: "short"; max?: number; required?: boolean; label?: string }
	/** `silent`: metadata the reader never sees (a code language), so it is not part of the text. */
	| { kind: "plain"; max?: number; required?: boolean; silent?: boolean; label?: string }
	| { kind: "code"; max?: number; required?: boolean; label?: string }
	| { kind: "url"; required?: boolean; absolute?: boolean; label?: string }
	/** `optional`: empty is allowed (the default colour then applies). */
	| { kind: "color"; optional?: boolean; label?: string }
	/** A whole number from `min` to `max`, kept as its digits; empty is allowed. */
	| { kind: "number"; min: number; max: number; default?: number; label?: string }
	| { kind: "enum"; options: readonly string[]; label?: string }
	| { kind: "bool"; label?: string }
	| { kind: "strings"; min?: number; max?: number; label?: string }
	/** A nested value: `block[name]` is an object with these keys. Keys the fields do not name are kept. */
	| { kind: "object"; fields: Readonly<Record<string, Field>>; label?: string }
	/** An address, typed or uploaded: `upload` stores the file and resolves to its URL. */
	| {
			kind: "image";
			upload(file: File, onProgress?: (fraction: number) => void): Promise<string>;
			/** `accept` of the file input. Default `image/*`. */
			accept?: string;
			required?: boolean;
			label?: string;
	  }
	/** One of `options`, saved as that option's `value` (a number stays a number). */
	| {
			kind: "select";
			options: readonly Readonly<{ value: string | number; label: string }>[];
			required?: boolean;
			label?: string;
	  }
	/** Child blocks of the same set (a column, a container). `types` limits what can be added inside. */
	| { kind: "blocks"; types?: readonly string[]; label?: string }
	/** `columnsFrom`: name of a `strings` field whose length is the number of columns (a table header). */
	| { kind: "grid"; columnsFrom?: string; label?: string }
	| {
			kind: "list";
			item: Readonly<Record<string, Field>>;
			min?: number;
			max?: number;
			/** Items a new block starts with. */
			start?: number;
			label?: string;
	  };

export interface BlockDef {
	label?: string;
	fields: Readonly<Record<string, Field>>;
}

export type FieldValue<F> = F extends {
	kind: "text" | "short" | "plain" | "code" | "url" | "color" | "number";
}
	? string
	: F extends { kind: "enum"; options: readonly (infer O)[] }
		? O
		: F extends { kind: "bool" }
			? boolean
			: F extends { kind: "strings" }
				? string[]
				: F extends { kind: "grid" }
					? string[][]
					: F extends { kind: "list"; item: infer I extends Readonly<Record<string, Field>> }
						? { [K in keyof I]: FieldValue<I[K]> }[]
						: F extends { kind: "object"; fields: infer O extends Readonly<Record<string, Field>> }
							? { [K in keyof O]: FieldValue<O[K]> }
							: F extends { kind: "image" }
								? string
								: F extends { kind: "select"; options: readonly { value: infer V }[] }
									? V
									: F extends { kind: "blocks" }
										? Block[]
										: never;

export type BlockOf<S extends Readonly<Record<string, BlockDef>>> = {
	[T in keyof S & string]: { id: string; type: T } & {
		[K in keyof S[T]["fields"]]: FieldValue<S[T]["fields"][K]>;
	};
}[keyof S & string];

/** Any block of any schema. */
export type Block = { id: string; type: string; [field: string]: unknown };

export interface BlockIssue {
	/** Id of the block. */
	id: string;
	/** Position of the block in the document. */
	index: number;
	type: string;
	/** Dotted path of the field: `alt`, `items.2.text`. Empty for the block itself. */
	path: string;
	code:
		| "required"
		| "too-long"
		| "too-few"
		| "too-many"
		| "invalid-url"
		| "invalid-option"
		| "invalid-color"
		| "unknown-type";
	max?: number;
	min?: number;
}

export interface BlockSet<S extends Readonly<Record<string, BlockDef>>> {
	readonly schema: S;
	readonly types: readonly (keyof S & string)[];
	create<T extends keyof S & string>(type: T, id?: string): Extract<BlockOf<S>, { type: T }>;
	validate(blocks: readonly Block[]): BlockIssue[];
}
