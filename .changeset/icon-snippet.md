---
"@codeatlasdev/ui": minor
---

A component's own `icon` prop (`KpiCard`, `EmptyState`, `PageShell`, `Chip`, `Toggle`, `CollectionGroup`, `LocaleSwitcher`, `NavigationMenuItem`, `NavigationMenuLink`, `CallToggle`) takes the icon component or a snippet: `{#snippet icon()}<Send size={18} />{/snippet}` is drawn as written instead of throwing `invalid_snippet_arguments` and taking the page down. The new `IconSource` type names it; data fields (nav items, menu entries) still take an `IconComponent` (#1807).
