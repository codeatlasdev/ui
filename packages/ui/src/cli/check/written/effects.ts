// `fetch-in-effect` and `mutate-in-effect` (#2818).
import type { Report } from "../styling.ts";
import type { declarations } from "./declarations.ts";
import { children, type Node, walk } from "./tree.ts";

const isFunction = (n: Node) => /Function(Expression|Declaration)$/.test(n.type);
const LOADING = /loading|busy|pending|fetching/i;
const LOADS = /^(fetch|load|get|list|query|request|search|find|read)/i;

interface Effect {
	mutation?: Node;
	loads: boolean;
	reads: Set<string>;
	writes: Set<string>;
}

/**
 * One `$effect` callback, following the functions of the file it calls. `tracked` is what reruns the effect: not a
 * callback it hands to something else, not `untrack`, not what follows an `await`.
 */
function readEffect(body: Node, functions: Map<string, Node>): Effect {
	const effect: Effect = { loads: false, reads: new Set(), writes: new Set() };
	const followed = new Set<Node>();
	const visit = (node: Node, tracked: boolean) => {
		// `await tick()` loads nothing.
		if (node.type === "AwaitExpression") {
			const awaited = node.argument?.callee as Node | undefined;
			if (LOADS.test(awaited?.name ?? awaited?.property?.name ?? "")) effect.loads = true;
		}
		if (node.type === "AssignmentExpression" || node.type === "UpdateExpression") {
			let target = (node.left ?? node.argument) as Node;
			while (target.type === "MemberExpression") target = target.object;
			if (target.name) effect.writes.add(target.name);
			if (node.right) visit(node.right, tracked);
			return;
		}
		if (node.type === "Identifier" && tracked) effect.reads.add(node.name!);
		if (node.type === "CallExpression") {
			const callee = node.callee as Node;
			const name = callee.name ?? callee.property?.name;
			if (name === "untrack") tracked = false;
			if (name === "fetch") effect.loads = true;
			if (tracked && /^mutate(Async)?$/.test(name ?? "") && callee.type === "MemberExpression")
				effect.mutation ??= node;
			const local = callee.type === "Identifier" ? functions.get(callee.name!) : undefined;
			if (local && !followed.has(local)) {
				followed.add(local);
				visit(local.body, tracked);
			}
			// An IIFE runs at once; any other function argument is a callback.
			if (isFunction(callee)) visit(callee.body, tracked);
			else visit(callee, tracked);
			for (const arg of node.arguments as Node[])
				visit(isFunction(arg) ? arg.body : arg, tracked && !isFunction(arg));
			return;
		}
		if (isFunction(node)) return visit(node.body, false);
		if (node.type === "MemberExpression" && !node.computed) return visit(node.object, tracked);
		for (const c of children(node)) visit(c, tracked);
	};
	visit(body, true);
	return effect;
}

export function checkEffects(
	scripts: Node[],
	{ state, functions }: ReturnType<typeof declarations>,
	report: Report
) {
	for (const script of scripts)
		walk(script, (n) => {
			if (n.type !== "CallExpression") return;
			const callee = n.callee as Node;
			if ((callee.name ?? callee.object?.name) !== "$effect") return;
			const fn = n.arguments[0] as Node | undefined;
			if (!fn || !isFunction(fn)) return;
			const e = readEffect(fn.body, functions);
			if (e.mutation)
				report(
					"mutate-in-effect",
					e.mutation.start,
					"a mutation is started by `$effect`, which its own state runs again",
					"Call it from the event that asks for it, or `untrack(() => m.mutate())`."
				);
			const looped = [...e.writes].find((w) => state.has(w) && (e.reads.has(w) || LOADING.test(w)));
			if (e.loads && looped)
				report(
					"fetch-in-effect",
					n.start,
					`\`$effect\` loads data by hand and writes \`${looped}\``,
					"Use `createResource` from `@codeatlasdev/ui/resource`, `const r = createResource((signal) => fetch(url, { signal }).then((x) => x.json()))`, with `<Boundary resource={r}>`; reload on a parameter with `$effect(() => { id; r.reload(); })`."
				);
		});
}
