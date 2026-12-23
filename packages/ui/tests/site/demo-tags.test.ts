import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const SITE = join(import.meta.dir, "../../../../site/src");
/** The props `Demo.astro` declares, and the ones it requires. */
const declared = [
	...(/interface Props \{([\s\S]*?)\n\}/
		.exec(readFileSync(join(SITE, "components/docs/Demo.astro"), "utf8"))?.[1]
		.matchAll(/^\t(\w+)(\??):/gm) ?? []),
];
const known = declared.map((m) => m[1]);
const required = declared.filter((m) => !m[2]).map((m) => m[1]);

/** A quoted or `{…}` value: nothing inside it is a prop name or the end of the tag. */
const VALUE = String.raw`"[^"]*"|'[^']*'|\{(?:[^{}]|\{[^{}]*\})*\}`;

/** What is wrong with each `<Demo>` of a page. No type check reads MDX, and one missing title stops the site build. */
function problems(mdx: string): string[] {
	const page = mdx.replace(/^[ \t]*```[\s\S]*?^[ \t]*```/gm, "");
	return [...page.matchAll(new RegExp(`<Demo\\b((?:${VALUE}|[^>"'{])*)>`, "g"))].flatMap(
		([, attrs]) => {
			const names: string[] = attrs.replace(new RegExp(VALUE, "g"), "").match(/[\w-]+/g) ?? [];
			return [
				...required.filter((p) => !names.includes(p)).map((p) => `no ${p}`),
				...names.filter((n) => !known.includes(n)).map((n) => `unknown ${n}`),
			];
		}
	);
}

describe("<Demo> in the docs pages", () => {
	it("is read with the props Demo.astro declares", () => {
		expect(required).toEqual(["title"]);
		expect(problems("<Demo code={Src}>")).toEqual(["no title", "unknown code"]);
		expect(problems('<Demo title="a > b" description="c" src={Src} stage>')).toEqual([]);
		expect(problems(`<Demo title="Split" description='size="md" by default'>`)).toEqual([]);
	});

	it("has a title and no prop that Demo.astro ignores", () => {
		const found = [...new Bun.Glob("content/**/*.mdx").scanSync(SITE)].flatMap((f) =>
			problems(readFileSync(join(SITE, f), "utf8")).map((p) => `${f}: ${p}`)
		);
		expect(found).toEqual([]);
	});
});
