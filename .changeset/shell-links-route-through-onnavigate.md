---
"@codeatlasdev/ui": patch
---

`AppShellLayout`: every internal link the shell draws now goes through `onNavigate` on a plain click (#1884). That covers panel and sidebar items, the `brandHref` brand, `TopNav`, the `RouteHeader` "+" and More rows. Before, the panel and sidebar items and the brand were bare links, so outside SvelteKit each click reloaded the document. `onNavigate` gets a second argument, `via`: `"tab"` for a module or tab switch, `"link"` for a link inside one. `createTabMemory().navigate` restores a tab's last screen on `"tab"` only, so a link goes exactly where it points. Without `onNavigate`, every link is the browser's again. Before, `TopNav` and the "+" swallowed the click inside a shell that had no router. A modified or middle click, a `target`, a `download` or another origin stays the browser's.
