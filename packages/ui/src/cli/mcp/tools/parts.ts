/** ca-ui-mcp tools: list_parts, get_migration, get_equivalent. */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { aliasOf } from "../../aliases.ts";
import { behaviourBetween, behaviourText, parseVersion } from "../../behaviour-changes.ts";
import { findEquivalent } from "../../equivalents.ts";
import { migrationMarkdown, migrationsBetween, minorBehaviour } from "../../migrations.ts";
import { didYouMean, squash } from "../../names.ts";
import { partsFile, migrations, releases, equivalents, text, fail } from "../data.ts";
import { args } from "../input.ts";

export function registerPartsTools(server: McpServer): void {
	server.registerTool(
		"list_parts",
		{
			description:
				"The official override surface of a component or a shipped style sheet: stable ca-* parts (classes you may target in app CSS), component-scoped CSS variables and data-* attributes, plus the internal parts that may change in any release. Use it before writing a `.ca-*` selector: a part not listed as stable is not safe across releases (open an issue and mark the workaround). `component` is case-insensitive and also takes a sheet (`prose`, `utilities`, `styles/text.css`); without it, lists every component and sheet with its counts.",
			inputSchema: args({ component: z.string().optional() }),
		},
		({ component }) => {
			const all = [...partsFile.components, ...partsFile.stylesheets];
			/** `styles/prose.css` also answers to `prose`. */
			const names = (name: string) => [name, name.replace(/^styles\/|\.css$/g, "")].map(squash);
			if (!component)
				return text(
					[
						partsFile.rule,
						"",
						...all.map(
							(c) =>
								`${c.name}: ${c.parts.filter((p) => p.stable).length} parts, ${c.variables.length} variables, ${c.data.length} data attributes`
						),
					].join("\n")
				);
			const hits = all.filter((c) => names(c.name).includes(squash(component)));
			if (!hits.length) {
				const known = all.map((c) => c.name);
				return fail(
					`No component "${component}" with styling hooks.${didYouMean(component, known)}`
				);
			}
			const code = (xs: string[]) => xs.map((x) => `\`${x}\``).join(" ");
			return text(
				[
					partsFile.rule,
					...hits.flatMap((c) => {
						const internal = c.parts.filter((p) => !p.stable).map((p) => p.name);
						return [
							"",
							`## ${c.name} (${c.import})`,
							`Stable parts: ${code(c.parts.filter((p) => p.stable).map((p) => p.name)) || "none"}`,
							...(internal.length
								? [`Internal (may change in any release): ${code(internal)}`]
								: []),
							`Variables: ${code(c.variables.filter((v) => !c.about?.[v])) || (c.variables.length ? "" : "none")}`,
							...c.variables.filter((v) => c.about?.[v]).map((v) => `- \`${v}\`: ${c.about?.[v]}`),
							`Data attributes: ${c.data.map((d) => `\`${d.name}\`${d.values.length ? ` (${d.values.join(" | ")})` : ""}`).join(", ") || "none"}`,
						];
					}),
				].join("\n")
			);
		}
	);

	server.registerTool(
		"get_migration",
		{
			description:
				'What an upgrade of @codeatlasdev/ui changes. `from` is the version the project is on and `to` the one it moves to (default: the newest), each a major (`4`) or a full version (`"5.0.0"`). Lists the breaking changes of the majors between them, as before -> after with why and whether `bunx @codeatlasdev/ui migrate --from <from> --to <to> --write` rewrites each (`yes`, `partial`, `no`), then the behaviour changes of the minors, each with what to do. Call it before upgrading, a minor included.',
			inputSchema: args({
				from: z.union([z.number().int().min(0), z.string()]),
				to: z.union([z.number().int().min(1), z.string()]).optional(),
			}),
		},
		({ from, to }) => {
			const low = parseVersion(String(from));
			const high = to === undefined ? undefined : parseVersion(String(to));
			if (!low || (to !== undefined && !high))
				return fail("`from` and `to` are versions such as 4, 5.0 or 5.2.0.");
			const newest = Math.max(...migrations.map((m) => m.major));
			const target = high?.[0] ?? newest;
			// Equal majors are fine: `5 -> 5` has the minors in between.
			if (low[0] > target)
				return fail(`Nothing between ${from} and ${to}: \`from\` must be lower than \`to\`.`);
			const range = migrationsBetween(low[0] as number, target, migrations);
			const minors = minorBehaviour(migrations, releases?.versions[0], releases?.behaviour);
			const range2 = { from: String(from), to: String(to ?? minors.newest) };
			const changes = behaviourBetween(minors.behaviour, {
				from: range2.from,
				to: to === undefined ? undefined : range2.to,
			});
			const parts = [
				...(range.length ? [migrationMarkdown(range)] : []),
				...(changes.length || !range.length ? [behaviourText(changes, range2)] : []),
			];
			return text(parts.join("\n"));
		}
	);

	server.registerTool(
		"get_equivalent",
		{
			description:
				"What replaces a React UI component (shadcn/ui, Radix, Base UI or MUI) in @codeatlasdev/ui: the target components with their import path, the prop renames, and for a component the library lacks, the gap issue and the workaround. `name` is the shadcn component (`Dialog`), a Radix/Base UI package (`@radix-ui/react-dialog`) or an MUI name (`Autocomplete`), case-insensitive. Without `name`, lists every shadcn component. Use it before porting a component, then `get_component` for the props.",
			inputSchema: args({ name: z.string().optional() }),
		},
		({ name }) => {
			if (!equivalents.length)
				return fail("No equivalence table in this build (dist/equivalents.json is missing).");
			if (!name)
				return text(
					equivalents
						.map(
							(r) => `- ${r.shadcn}: ${r.gap ? `no equivalent (gap #${r.gap})` : r.to.join(", ")}`
						)
						.join("\n")
				);
			const row = findEquivalent(equivalents, name);
			const alias = !row && aliasOf(name);
			if (alias)
				return text(
					`${name}\n-> ${alias[0]}: ${alias[1]}. get_component or get_export has its API.`
				);
			if (!row)
				return fail(
					`No row for "${name}". Call get_equivalent without a name to list the shadcn components, or search_demos / get_component with a description.`
				);
			const lines = [`${row.shadcn}${row.mui ? ` (MUI ${row.mui})` : ""}`];
			if (row.gap)
				lines.push(
					`No equivalent component (gap #${row.gap}). The nearest building block: ${row.to.join(", ")}.`,
					`workaround: ${row.workaround}`
				);
			else lines.push(...row.to.map((n) => `-> ${n} (${row.imports[n]})`));
			for (const [from, to] of Object.entries(row.props ?? {})) lines.push(`prop ${from} -> ${to}`);
			if (row.notes) lines.push(row.notes);
			return text(lines.join("\n"));
		}
	);
}
