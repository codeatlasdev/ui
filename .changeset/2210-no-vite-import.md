---
"@codeatlasdev/ui": patch
---

`caThemePlugin`: the dev server starts in isolated installs (Bun's global store, pnpm). It no longer imports `vite`, which the package does not declare; the font packages linked from outside the project are added to the `server.fs.allow` list Vite already resolved (#2210)
