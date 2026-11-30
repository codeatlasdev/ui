---
"@codeatlasdev/ui": patch
---

Focus (#1229, part): `--ca-focus-offset` sets where the one focus ring sits on an element (not inherited, so a control inside keeps the default). Accordion, BottomNav, DocsNav, FilterGroup, LocaleSwitcher, the nav panel links, Rail and SiteHeader use it for their inset ring instead of a focus rule of their own; the ring is unchanged, measured against a baseline taken before.
