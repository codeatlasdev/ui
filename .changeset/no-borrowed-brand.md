---
"@codeatlasdev/ui": minor
---

`AuthLayout` and `Rail` no longer show our own "CA" mark, or the name "CodeAtlas UI", in an app that set no brand (#2787). `logoName` alone draws the initials of the app (`My App`: MA); with no `logoName`, `logoMark` or `brand` there is no logo. An app that relied on the default sets `logoMark="CA" logoName="CodeAtlas UI"`.
