---
"@codeatlasdev/ui": patch
---

Focus (#1229, part): the base focus ring reads `--ca-border-width-focus` like every component did, so an app that raises the token gets one ring width everywhere. Twelve component rules that only restated the base ring are gone (Button, IconButton, the layer close button, ShellBrand, LinkCard, DocsShell pager and header actions, SegmentedControl, ToggleGroup, AudioPlayer, interactive Surface); the ring is unchanged, measured against a baseline taken before.
