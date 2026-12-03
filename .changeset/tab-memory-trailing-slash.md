---
"@codeatlasdev/ui": patch
---

`createTabMemory` and `tabOf` handle tab roots with a trailing slash (`/app/users/`, as Astro and static hosts write them): a page under such a root now belongs to its tab, so switching tabs returns to it.
