---
"@codeatlasdev/ui": patch
---

A closing overlay (`Dialog`, `Sheet`, `Drawer`, `AlertDialog`, `MobilePane`, every user of `createPresence`) unmounts after its exit even when an endless animation runs inside it, such as a `Spinner`: the exit waited on every running animation and kept the closed dialog mounted for good (#1334).
