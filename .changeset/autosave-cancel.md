---
"@codeatlasdev/ui": minor
---

`onsave` on `Select`, `Switch` and `TextField` (#1896): resolve `"cancel"` when the person declined (a confirmation answered No) and the field goes back to the last saved value, with no status, no error and no "Try again". `false` or a throw still keeps the new value and shows the error.
