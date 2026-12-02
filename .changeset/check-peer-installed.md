---
"@codeatlasdev/ui": patch
---

`codeatlas-ui check` (rule `optional-peer`) and `doctor` no longer count an optional peer as installed because `package.json` lists it: the peer must be in `node_modules` (of the project or a directory above it). A peer that is listed but missing is reported as `listed in package.json but not installed`, with the project's install command as the fix (`bun install`, `pnpm install`, `yarn` or `npm install`, by its lockfile); one that is not listed keeps the add command (`bun add echarts`, by the same lockfile). Yarn Plug'n'Play, which has no `node_modules`, trusts the listing. The PostToolUse hook (`check --changed --emit`) reports it for the edited `.svelte`.
