import { loadDocs } from "~/lib/docs";
import { buildSearchIndex } from "~/lib/search-index";

export async function GET() {
	const { entries } = await loadDocs();
	return new Response(JSON.stringify(buildSearchIndex(entries)), {
		headers: { "content-type": "application/json" },
	});
}
