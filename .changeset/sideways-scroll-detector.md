---
"@codeatlasdev/ui": minor
---

New detector and rule `sideways-scroll`: a page wider than its window, at any width. It runs first and names the box that causes it (the outermost one wider than its parent, such as a grid track sized by its widest child), so a phone that zooms out to fit a wide page shows the cause instead of a list of gutter findings with negative distances. A box that scrolls inside itself (`overflow-x: auto`) is not reported. It runs in the dev audit overlay and in `detect`.
