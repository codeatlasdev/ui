// The worker half of the layout test: what an app's own `layout.worker.ts` looks like.
import { serveLayout } from "./index.js";

serveLayout({
	dagre: () => import("@dagrejs/dagre"),
	elk: () => import("elkjs/lib/elk.bundled.js"),
});
