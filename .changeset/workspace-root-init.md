---
"@codeatlasdev/ui": minor
---

`init` and `doctor` understand a monorepo root (#1809). At a root with `workspaces` (npm, yarn, bun, a `catalog` included) or a `pnpm-workspace.yaml`, they no longer say "no SvelteKit or Astro project found". They name the apps that hold the kit and say where to run what: `init --agents` once at the root, and `init` (and `doctor`) in each app. The note about running the hooks through `npx` says that the apps depend on the package and the root does not, and how to add it there. The omp hook's start text now says when the installed package is newer than the hook, with the `init --agents omp --write` that updates it.
