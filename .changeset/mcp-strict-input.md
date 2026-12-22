---
"@codeatlasdev/ui": minor
---

`ca-ui-mcp` answers a wrong call with what is right (#2184). An argument a tool does not have is an error that names it and lists the ones it takes; before, it was dropped, so `get_rules({ ruleId: "target-size" })` returned the whole index as if the call had been right. A name that is not found comes with the nearest real ones (`get_component "Buton"` suggests `Button`), and `get_component` and `get_export` point at each other when the name is in the other list. `get_demo` reads four-digit ids: demos `#5000` and up, which the searches returned, could not be fetched.
