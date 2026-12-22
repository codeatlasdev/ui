---
"@codeatlasdev/ui": patch
---

The Pipeline, Inbox and Welcome back demos (5060, 5065, 5067) are whole pages: pasted into a route they fill the window (#2287). They carried the 34rem box of the docs preview, which left the phone's action bar in the middle of the screen. They also have a colour per kind, realistic data and drawn empty states, and pass the library's own audit. The brand link of `AuthLayout` above the form has the full touch target on a touch screen.
