---
"@codeatlasdev/ui": patch
---

`codeatlas-ui audit`: a button that navigates during the tap check (`focus-after-tap`) no longer makes the page "not render". The tap check runs last with navigation of the page blocked, so the other findings of the page and the buttons after the one that navigates are judged on the original page. "Could not render" is now reported only when the route itself fails (HTTP error, crash, blank, a state out of reach); a route that rendered and could not be judged is `incomplete` ("could not be audited"), still exit 1.
