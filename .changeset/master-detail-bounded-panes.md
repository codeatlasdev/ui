---
"@codeatlasdev/ui": patch
---

MasterDetail: the list, the detail and the aside stay inside the component's height and scroll there (#1812). Before, the grid's single row grew to the tallest column, and the inline detail and aside kept a `<dialog>`'s content height. A 50-row list or a long thread then made the page scroll, and a reply field at the bottom of the detail ended below the fold.

Opening the detail or the aside in place no longer moves focus (#1839). `show()` focused the first control inside, so opening the aside column moved focus from the button that opened it. The two panes now open with the `open` attribute. The headers of the narrow detail and of the aside drawer are no longer `<header>` elements, so the two are not duplicate banner landmarks when both are open.
