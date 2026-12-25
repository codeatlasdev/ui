// `hand-format` (#2838): money, numbers and dates written without the library's formatters.
import type { Report } from "../styling.ts";
import { type Node, walk } from "./tree.ts";

const LOCALE_CALL: Record<string, string> = {
	toLocaleDateString: "formatDate",
	toLocaleTimeString: "formatDate",
	toLocaleString: "formatNumber",
};
const INTL: Record<string, string> = {
	NumberFormat: "formatCurrency",
	DateTimeFormat: "formatDate",
};
/** A currency sign before the value (`R$ {`, `€${`, `"R$ " +`) or right after it. A lone `${` is JS interpolation. */
const SIGN_BEFORE =
	/(?:(?:R|US)\$|[€£¥]|\$(?=\$\{)|\$ (?=\{))\s*["'`]?\s*\+?\s*(?:\$?\{)?[^{}"'`;]*$/;
const SIGN_AFTER = /^\([^()]*\)[\s})"'`+]{0,4}(?:[€£¥])/;

const useInstead = (name: string) =>
	`Use \`${name}\`: \`import { ${name} } from "@codeatlasdev/ui"\`.`;

export function checkHandFormat(roots: Node[], src: string, report: Report) {
	for (const root of roots)
		walk(root, (n, above) => {
			if (n.type === "NewExpression" || n.type === "CallExpression") {
				const callee = n.callee as Node;
				if (callee.type !== "MemberExpression") return;
				const prop = callee.property.name as string;
				if (callee.object.name === "Intl" && Object.hasOwn(INTL, prop)) {
					// `Intl.DateTimeFormat().resolvedOptions().timeZone` reads the zone and formats nothing.
					if (above.at(-1)?.property?.name !== "resolvedOptions")
						report(
							"hand-format",
							n.start,
							`\`Intl.${prop}\` formats by hand`,
							useInstead(INTL[prop])
						);
				} else if (Object.hasOwn(LOCALE_CALL, prop))
					report(
						"hand-format",
						n.start,
						`\`${prop}\` formats by hand`,
						useInstead(LOCALE_CALL[prop])
					);
				else if (prop === "toFixed") {
					const at = (callee.property as any).start as number;
					// A sign stands close; one space for many, as the pattern has three places that could take them.
					const near = src.slice(Math.max(0, at - 200), at);
					const before = near.slice(near.lastIndexOf("\n") + 1).replace(/\s+/g, " ");
					if (SIGN_BEFORE.test(before) || SIGN_AFTER.test(src.slice(at + prop.length, at + 60)))
						report(
							"hand-format",
							n.start,
							"money written with `toFixed`",
							useInstead("formatCurrency")
						);
				}
			}
		});
}
