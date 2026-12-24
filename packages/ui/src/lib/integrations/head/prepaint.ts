/**
 * What an app adds to the theme init script (#1795): a desktop shell decides its window chrome, platform classes and
 * surface style before the first frame, in the same script as the kit, so it never keeps a copy of that script.
 */
export interface Prepaint {
	/** Set on `<html>` before the first paint, after the kit's own: `{ "data-style": "solid" }` forces a style. */
	attributes?: Record<string, string>;
	/** Added to `<html>` before the first paint: `["custom-chrome"]`. */
	classes?: string[];
	/**
	 * JavaScript run in the same script, with `html` (the `<html>` element) in scope, after the scheme, preset and style
	 * are applied: a platform probe that adds its own classes. A throw is caught and leaves the rest of the script working.
	 */
	script?: string;
}

const ATTRIBUTE = /^[a-z][\w:.-]*$/i;
const CLASS = /^[^\s"'<>]+$/;

/** A value inside the inline `<script>`: JSON, with `<` escaped so no value can close the tag. */
export const lit = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c");

/** The statements of `p` over `h` (the init script's `<html>`); `""` when there is nothing to add. Throws on a bad name. */
export function prepaintScript(p: Prepaint | undefined): string {
	const attributes = Object.entries(p?.attributes ?? {});
	const classes = p?.classes ?? [];
	for (const [name] of attributes)
		if (!ATTRIBUTE.test(name))
			throw new Error(`[codeatlasdev/ui] prepaint.attributes: "${name}" is not an attribute name`);
	for (const name of classes)
		if (!CLASS.test(name))
			throw new Error(`[codeatlasdev/ui] prepaint.classes: "${name}" is not a class name`);
	return [
		...attributes.map(([name, value]) => `h.setAttribute(${lit(name)},${lit(value)});`),
		classes.length ? `h.classList.add.apply(h.classList,${lit(classes)});` : "",
		// The newline ends a trailing `//` comment of the app's script.
		p?.script
			? `try{(function(html){${p.script.replace(/<\/(script)/gi, "<\\/$1")}\n})(h)}catch(e){}`
			: "",
	].join("");
}
