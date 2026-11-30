---
"@codeatlasdev/ui": minor
---

Menus: `createMenu()` and `MenuHost` open one data-driven menu from a `contextmenu` event, a button click or a long press (icons, shortcut column, destructive, separators, submenus, checkable rows). `DropdownMenuItem` and `DropdownMenuCheckboxItem` get a platform-aware `shortcut` hint (a `kbd` with the keys also spoken in words), and `DropdownMenu` an `anchorTo` element. NavigationMenu: `NavigationMenuItem` takes `icon`, `current`, `badge` and `columns`, the new `NavigationMenuSection` titles a group of links, `NavigationMenuLink` takes `icon` and `badge` and fills the icon block of the current link, and `variant="pill"` draws the list as one centered bar with every panel centered under it, inside the window.
