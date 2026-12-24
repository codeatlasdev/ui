---
"@codeatlasdev/ui": patch
---

Security: the CLI, the MCP tools and the theme output no longer trust what they are handed.

- MCP `audit_screen` refuses `login`, `chrome`, a `cdp` off this machine, a `storageState` outside the project and a target that is not http(s). Use `codeatlas-ui audit` in a terminal for `--login`, `--chrome` or a remote `--cdp`, or save the signed-in session in the project and pass `storageState`. `check_svelte` reads a `path` only inside the project: pass `source` for other text.
- `--header` / `headers` go only to the origin of the audited URL.
- The CLI never writes through a link that leaves the project.
- A theme value cannot close the inline `<style>` or `<script>`, a preset id has no quotes, brackets or braces, and an override is one CSS value. The address of a `url()` that holds quotes or brackets must be quoted.
- Page text, console messages and issue titles are quoted on one line and marked as data.
- `caThemeHandle` is no longer switched off by a page that only mentions the init script's id.
