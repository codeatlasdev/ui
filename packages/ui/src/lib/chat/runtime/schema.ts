// The edited arguments of a server interrupt, checked against the `responseSchema` it sent: an object of
// scalar fields, the shape the form draws. `pattern` is not run: it comes from the agent and could stall the page.

interface Property {
	type?: string;
	enum?: unknown[];
	minimum?: number;
	maximum?: number;
	minLength?: number;
	maxLength?: number;
}

interface ObjectSchema {
	properties?: Record<string, Property>;
	required?: string[];
}

function fits(value: unknown, rule: Property): boolean {
	if (rule.enum && !rule.enum.includes(value)) return false;
	if (rule.type === "string" || typeof value === "string") {
		if (rule.type && rule.type !== "string") return false;
		const { length } = value as string;
		return (
			typeof value === "string" &&
			length >= (rule.minLength ?? 0) &&
			length <= (rule.maxLength ?? length)
		);
	}
	if (rule.type === "boolean") return typeof value === "boolean";
	if (rule.type === "number" || rule.type === "integer") {
		if (typeof value !== "number" || !Number.isFinite(value)) return false;
		if (rule.type === "integer" && !Number.isInteger(value)) return false;
		return value >= (rule.minimum ?? value) && value <= (rule.maximum ?? value);
	}
	return true;
}

/** Whether `input` answers the `input` object of `responseSchema`. No schema: nothing to check. */
export function acceptsInput(responseSchema: unknown, input: unknown): boolean {
	const schema = (responseSchema as { properties?: { input?: ObjectSchema } } | undefined)
		?.properties?.input;
	if (!schema?.properties) return true;
	if (!input || typeof input !== "object" || Array.isArray(input)) return false;
	const given = input as Record<string, unknown>;
	if (schema.required?.some((key) => given[key] === undefined)) return false;
	return Object.entries(schema.properties).every(
		([key, rule]) => !Object.hasOwn(given, key) || fits(given[key], rule)
	);
}
