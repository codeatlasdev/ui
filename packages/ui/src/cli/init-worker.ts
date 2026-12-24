// The service worker `init --with pwa` writes, for each major of SvelteKit.

const SW_HEAD = `/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
`;

/**
 * Both Kit majors hand the worker the build id and the file lists; \`createAppServiceWorker\` holds the cache
 * rules: it waits to take over on an update (\`skipWaiting\` only on the first install), keeps the offline page
 * through a sign-out and never touches API calls.
 */
const SW_BODY = `import { createAppServiceWorker } from "@codeatlasdev/ui/offline/worker";

if (!import.meta.env.DEV) createAppServiceWorker({ version, precache: [...BUILD, ...FILES] });
`;

/** Kit 2: \`$service-worker\` exports \`build\`, \`files\` and \`version\`. */
export const SW_KIT2 = `${SW_HEAD}import { build as BUILD, files as FILES, version } from "$service-worker";
${SW_BODY}`;

/**
 * Kit 3 removed \`$service-worker\`: the file lists live in \`$app/manifest\` and \`version\` in \`$app/env\`.
 * \`$app/forms\`, \`/navigation\` and \`/state\` cannot be imported into a worker (the build fails with
 * \`service_worker_invalid_import\`).
 */
export const SW_KIT3 = `${SW_HEAD}import { assets, immutable } from "$app/manifest";
import { version } from "$app/env";

const BUILD = immutable.map((f) => f.path);
const FILES = assets.map((f) => f.path);
${SW_BODY}`;
