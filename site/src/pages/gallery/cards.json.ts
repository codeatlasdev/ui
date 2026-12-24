import { toRecord } from "~/lib/gallery-card";
import { LISTED } from "~/lib/gallery-items";
import type { IndexEntry } from "../../../../packages/ui/scripts/index-build";
import index from "../../../public/api/v1/index.json";

/** Every card of /gallery/ with what its search reads. The page itself carries only the first ones. */
export function GET() {
	const entries = new Map((index.entries as IndexEntry[]).map((e) => [e.id, e]));
	return new Response(JSON.stringify(LISTED.map((item) => toRecord(item, entries.get(item.id)))), {
		headers: { "content-type": "application/json" },
	});
}
