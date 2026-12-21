---
"@codeatlasdev/ui": minor
---

`InstallDialog` (closes #1829): the install steps in a dialog the app opens itself, from a menu item, a help page or a "Get the app" button, where `InstallPrompt` is a banner that shows on its own rules. It is a `Dialog` with the `InstallGuide` of this browser and system and an optional `media` snippet above it (a short video of the steps). `bind:open` opens and closes it, `title` replaces the catalog's "Install this app", `env` picks another browser's steps, and the other props go to the `Dialog`.
