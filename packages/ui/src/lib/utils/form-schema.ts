// What `useForm` accepts as a `schema`, and how each kind is asked for its errors (split from use-form.svelte.ts).

// Generic schema duck-type — works with Zod, Valibot, or a plain object.
export type ValidationSchema<K extends string> =
	| {
			parse?: (data: Record<K, string>) => unknown;
			safeParse?: (data: Record<K, string>) => {
				success: boolean;
				error?: { flatten?: () => { fieldErrors: Partial<Record<K, string[]>> } };
			};
			_run?: (
				data: Record<K, string>,
				config: unknown
			) => {
				output: unknown;
				issues?: Array<{ path: (string | number)[]; message: string }>;
			};
	  }
	| ((data: Record<K, string>) => Partial<Record<K, string>>);

export function runSchema<K extends string>(
	schema: ValidationSchema<K>,
	data: Record<K, string>
): Partial<Record<K, string>> {
	if (typeof schema === "function") return schema(data);

	// Zod safeParse
	if ("safeParse" in schema && schema.safeParse) {
		const result = schema.safeParse(data);
		if (result.success) return {};
		const flat = result.error?.flatten?.();
		const errs: Partial<Record<K, string>> = {};
		if (flat) {
			for (const [k, v] of Object.entries(flat.fieldErrors)) {
				errs[k as K] = (v as string[])[0];
			}
		}
		return errs;
	}

	// Valibot _run
	if ("_run" in schema && schema._run) {
		const result = schema._run(data, {});
		if (!result.issues?.length) return {};
		const errs: Partial<Record<K, string>> = {};
		for (const issue of result.issues) {
			const key = String(issue.path?.[0]) as K;
			if (key && !errs[key]) errs[key] = issue.message;
		}
		return errs;
	}

	return {};
}
