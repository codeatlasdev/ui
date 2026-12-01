// ─── The Lexical engine, loaded when an editor mounts ───────────────────────────────────────────────
// `lexical`, `@lexical/rich-text` and `@lexical/history` are optional peers and touch the DOM, so they are loaded
// by a function the app writes (its own `import()` calls, bundled by its bundler: a bare specifier hidden in
// this package would reach the browser unresolved, #712) and only ever from `onMount` code. A missing one is an
// error that names what to install.

import type * as History from "@lexical/history";
import type * as RichText from "@lexical/rich-text";
import type * as Lexical from "lexical";

/** Returns the three modules, in any order: `() => Promise.all([import("lexical"), import("@lexical/rich-text"), import("@lexical/history")])`. */
export type EngineLoader = () => Promise<readonly unknown[]>;

export const ENGINE_PEERS = ["lexical", "@lexical/rich-text", "@lexical/history"] as const;

/** The variable token: a text node in `token` mode (it is typed, moved over and deleted as one piece) that carries its key. */
export interface VariableToken {
	new (label: string, key: string): Lexical.TextNode;
}

export interface Engine {
	lexical: typeof Lexical;
	richText: typeof RichText;
	history: typeof History;
	Variable: VariableToken;
	/** The key a node carries, or `undefined` when it is not a variable token. */
	variableKey(node: Lexical.LexicalNode | null | undefined): string | undefined;
}

const cache = new WeakMap<object, Pick<Engine, "Variable" | "variableKey">>();

function variableClass(L: typeof Lexical): Pick<Engine, "Variable" | "variableKey"> {
	const known = cache.get(L);
	if (known) return known;
	const keyState = L.createState("ca-variable-key", {
		parse: (v) => (typeof v === "string" ? v : ""),
	});
	class Variable extends L.TextNode {
		constructor(label = "", key = "") {
			super(label);
			this.setMode("token");
			if (key) L.$setState(this, keyState, key);
		}
		$config() {
			return this.config("ca-variable", {
				extends: L.TextNode,
				stateConfigs: [{ stateConfig: keyState, flat: true }],
			});
		}
		createDOM(config: Lexical.EditorConfig, editor?: Lexical.LexicalEditor) {
			const dom = super.createDOM(config, editor);
			dom.classList.add("ca-rte__variable");
			dom.dataset.variable = L.$getState(this, keyState);
			return dom;
		}
		updateDOM(prev: this, dom: HTMLElement, config: Lexical.EditorConfig) {
			const changed = super.updateDOM(prev, dom, config);
			dom.dataset.variable = L.$getState(this, keyState);
			return changed;
		}
	}
	const made = {
		Variable: Variable as unknown as VariableToken,
		variableKey: (node: Lexical.LexicalNode | null | undefined) =>
			node instanceof Variable ? L.$getState(node, keyState) || undefined : undefined,
	};
	cache.set(L, made);
	return made;
}

export async function loadEngine(load: EngineLoader): Promise<Engine> {
	try {
		const mods = await load();
		/** The module that exports `fn`, whether the loader gave the namespace or its `default`. */
		const pick = <T>(fn: string): T | undefined => {
			for (const m of mods as Record<string, unknown>[])
				for (const c of [m, m?.default as Record<string, unknown> | undefined])
					if (typeof c?.[fn] === "function") return c as T;
		};
		const lexical = pick<typeof Lexical>("createEditor");
		const richText = pick<typeof RichText>("registerRichText");
		const history = pick<typeof History>("registerHistory");
		if (!lexical || !richText || !history)
			throw new Error("the loader did not return all three modules");
		return { lexical, richText, history, ...variableClass(lexical) };
	} catch (cause) {
		throw new Error(
			`[ca-ui] <RichTextEditor> needs the optional peers ${ENGINE_PEERS.map((p) => `"${p}"`).join(", ")}: install them and pass engine={() => Promise.all([import("lexical"), import("@lexical/rich-text"), import("@lexical/history")])}.`,
			{ cause }
		);
	}
}
