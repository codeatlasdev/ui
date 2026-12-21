---
"@codeatlasdev/ui": patch
---

`PropertyList` keeps the focus ring (#2124). The editable value of a `PropertyRow` (the inline-edit button or the popover trigger) and the collapse toggle of a `PropertyList` reset themselves with `all: unset`, which also erased the page's `:focus-visible` outline, so Tab onto them showed nothing. They now use the bare button reset of `EditableList`: the core ring is drawn at `--ca-focus-offset: 2px`, they get the pointer cursor back, and their size and look at rest are unchanged. The bare reset also inherits the letter and word spacing of its context, so a toggle inside a heading keeps the heading's tracking.
