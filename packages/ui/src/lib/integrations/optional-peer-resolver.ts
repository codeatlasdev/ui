import type { Rollup } from "vite";
import { installCommand, missingPeerMessage, peerOf } from "./optional-peers.js";

/** What Vite resolves a missing optional peer to: a placeholder module with no exports. */
const OPTIONAL_PEER_STUB = "__vite-optional-peer-dep";

type ResolveId = (
	this: Rollup.PluginContext,
	source: string,
	importer: string | undefined,
	options: Parameters<Rollup.PluginContext["resolve"]>[2]
) => Promise<null>;

/**
 * `resolveId` for the entries that import an optional peer (`charts` needs `echarts`; `table`, `code`, `markdown`,
 * `testing` likewise): when the peer cannot be resolved, from the app's file that imports the entry or from the entry
 * itself, the build stops here and names the peer and the install command. Without it Vite swaps the peer for an empty
 * placeholder and Rolldown fails later with `MISSING_EXPORT ... __vite-optional-peer-dep`, which names no package.
 * Always resolves to `null`: it only checks, the entry is resolved by the next plugin.
 */
export function optionalPeerResolver(): ResolveId {
	const known = new Set<string>();
	return async function resolveId(source, importer, options) {
		const need = peerOf(source);
		if (!need || !importer || known.has(source)) return null;
		const found = async (from: string) => {
			const r = await this.resolve(need.peer, from, { skipSelf: true, ...options });
			return !!r && !r.id.includes(OPTIONAL_PEER_STUB);
		};
		if (await found(importer)) known.add(source);
		else {
			// A workspace app that does not list the peer itself still builds when the entry's own package has it.
			const entry = await this.resolve(source, importer, { skipSelf: true, ...options });
			if (entry && !entry.external && (await found(entry.id))) known.add(source);
			else
				this.error(
					`[codeatlasdev/ui] ${missingPeerMessage(need)}.\n  Fix: ${installCommand(need.peer)}\n  (imported from ${importer})`
				);
		}
		return null;
	};
}
