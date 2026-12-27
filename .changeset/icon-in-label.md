---
"@codeatlasdev/ui": patch
---

An icon written inside the label of a `Button`, `TabsTrigger`, `Badge`, `DropdownMenuSubTrigger` or `NavigationMenuLink` is now centred on the text, with the gap of the icon slot (#3077). `codeatlas-ui check` `icon-child` also covers `TabsTrigger` and menu items, and `audit` reports an icon and a label whose centres differ by more than 1 px under the same rule.
