// What `useForm` accepts as a `schema`, and how each kind is asked for its errors (split from use-form.svelte.ts).

import { devWarn } from "./dev-warn.js";

type Key = PropertyKey | { key: PropertyKey };

interface Issue {
	message: string;
	path?: readonly Key[];
}

/** A Standard Schema (standardschema.dev): Zod 3.24+, Valibot 1, ArkType. */
interface StandardSchema {
	"~standard": { validate(value: unknown): unknown };
}

/** An older Zod. */
interface SafeParseSchema {
	safeParse(data: unknown): { success: boolean; error?: { issues: readonly Issue[] } };
}

export type ValidationSchema<K extends string> =
	| StandardSchema
	| SafeParseSchema
	| ((data: Record<K, string>) => Partial<Record<K, string>>);

export interface SchemaErrors<K extends string> {
	fields: Partial<Record<K, string>>;
	/** The first issue that belongs to no field: a refinement without a path, or a key the form has no field for. */
	form?: string;
}

/** A schema that validates nothing is said out loud; 6.0 throws. A throw here would break a form that submits. */
function unvalidated(why: string): readonly Issue[] {
	devWarn("form-schema", `useForm: ${why} Nothing is validated.`);
	return [];
}

/** The issues of a schema object. */
function issuesOf(schema: object, data: unknown): readonly Issue[] {
	if ("~standard" in schema) {
		const result = (schema as StandardSchema)["~standard"].validate(data) as {
			issues?: readonly Issue[];
			then?: unknown;
		};
		if (typeof result.then === "function") {
			// The answer is dropped; its rejection must not surface as unhandled.
			void (result as unknown as Promise<unknown>).catch(() => {});
			return unvalidated("the schema is async, which `validate()` cannot wait for.");
		}
		return result.issues ?? [];
	}
	if ("safeParse" in schema) {
		const result = (schema as SafeParseSchema).safeParse(data);
		return result.success ? [] : (result.error?.issues ?? [{ message: "Invalid" }]);
	}
	return unvalidated(
		"unknown schema. Pass a function, or a Standard Schema (Zod 3.24+, Valibot 1, ArkType)."
	);
}

export function runSchema<K extends string>(
	schema: ValidationSchema<K>,
	data: Record<string, unknown>,
	names: object
): SchemaErrors<K> {
	// ArkType's schemas are functions too: the standard property wins.
	const issues =
		typeof schema === "function" && !("~standard" in schema)
			? Object.entries(schema(data as Record<K, string>)).map(([k, message]) => ({
					message: message as string | undefined,
					path: [k],
				}))
			: issuesOf(schema, data);
	const found: SchemaErrors<K> = { fields: {} };
	for (const { message, path } of issues) {
		if (!message) continue;
		const head = path?.[0];
		const key = typeof head === "object" ? head.key : head;
		if (key !== undefined && Object.hasOwn(names, key)) found.fields[key as K] ??= message;
		else found.form ??= message;
	}
	return found;
}
