---
"@codeatlasdev/ui": minor
---

Every action is also an attachment (#1914): `{@attach longpress({ onlongpress: open })}`, `{@attach scrollFocusable()}`, on an element or on any component that spreads its attributes, which `use:` cannot do. It covers everything in `@codeatlasdev/ui/actions`, `mask`, `reveal`, `stagger`, `sound` and `warmOnIdle`; `liveFlash` takes a getter, `{@attach liveFlash(() => row.total)}`. Events are options with their own types: `onlongpress`, `onswipeaction` and `clipboard({ text, oncopy })`. `use:` keeps working as before; Svelte 5.62 warns about it, so the package itself no longer uses it. New export `attachable()` gives an action of your own both spellings.

The skill references and `get_export` (MCP) now show the usage example of a function, store or constant next to its type; before, the `@example` was dropped.
