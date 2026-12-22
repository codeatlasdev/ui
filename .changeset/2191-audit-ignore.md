---
"@codeatlasdev/ui": minor
---

`data-ca-audit-ignore="<rule>: <reason>"` excuses a finding you accept on purpose, in the markup (#2191). One attribute for every tool: the audit, `audit_screen`, the dev overlay, `detect`, `detectPage`, `detectCraft`, `auditLayout` and `auditAlive`. It names one or more rules (`overlap` stands for every rule about one thing over another), covers the element and what is inside it, and a finding on another element that names it. Without a reason the finding stays and says so. The report lists every exception with its reason, and the dev overlay counts them.
