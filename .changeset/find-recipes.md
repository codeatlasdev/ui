---
"@codeatlasdev/ui": minor
---

Agents find a screen from a plain request. `get_recipe` serves a page for every `Screen` kind (record, wizard, board, inbox and the rest) and matches whole words in English or Portuguese: "record detail with edit" or "tela de pedidos com filtros" answer the right page, and "board" no longer answers the dashboard (#2467). `get_export` knows `createResource` and `Resource`, and lists the members of exported classes (#2468).
