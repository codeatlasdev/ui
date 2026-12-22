import { afterAll, describe, expect, it } from "bun:test";
import { buildCatalog } from "../../src/cli/check/catalog.ts";
import { runCheck } from "../../src/cli/check/run.ts";
import { project } from "../_helpers/project";
import { cleanTmp } from "../_helpers/tmp";

afterAll(cleanTmp);

const catalog = buildCatalog({
	manifest: { components: [], exports: [] },
	parts: { components: [] },
	packageExports: ["."],
});
const PT = '<I18nProvider locale="pt-BR">{@render children()}</I18nProvider>\n';
const page = (body: string, names = "formatCurrency, formatDate") =>
	`<script lang="ts">\n\timport { ${names} } from "@codeatlasdev/ui";\n</script>\n${body}\n`;
const found = (body: string, layout = PT, names?: string) =>
	runCheck(["src/+page.svelte"], catalog, {
		cwd: project({ "src/+layout.svelte": layout, "src/+page.svelte": page(body, names) }),
		guard: false,
	})
		.findings.filter((f) => f.rule === "formatter-locale")
		.map((f) => `${f.source.line} ${f.message}`);

describe("formatter-locale: a value written in English in an app of another language (#2278)", () => {
	it("reports each call with no locale, and names useFormat", () => {
		const hits = found('<p>{formatDate(o.date)}</p>\n<p>{formatCurrency(sum(a, b), "BRL")}</p>');
		expect(hits).toHaveLength(2);
		expect(hits[0]).toStartWith("4 ");
		expect(hits[0]).toContain("useFormat()");
		expect(found("<p>{d(o.date)}</p>", PT, "formatDate as d")).toHaveLength(1);
	});

	it("passes a call that says its locale", () => {
		expect(
			found('<p>{formatDate(o.date, "pt-BR")} {formatCurrency(pick("a, b"), "BRL", locale())}</p>')
		).toEqual([]);
	});

	it("passes an app in English, and a function of the app with the same name", () => {
		const call = "<p>{formatDate(o.date)}</p>";
		expect(found(call, '<I18nProvider locale="en">x</I18nProvider>\n')).toEqual([]);
		expect(found(call, "<p>x</p>\n")).toEqual([]);
		expect(found(call, PT, "formatNumber")).toEqual([]);
	});

	it("counts a locale chosen at run time, and setLocale", () => {
		const call = "<p>{formatDate(o.date)}</p>";
		expect(found(call, "<I18nProvider locale={data.locale}>x</I18nProvider>\n")).toHaveLength(1);
		expect(found(call, '<script>setLocale("pt-BR");</script>\n')).toHaveLength(1);
	});
});
