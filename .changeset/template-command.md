---
"@codeatlasdev/ui": minor
---

New command `codeatlas-ui template`: it lists the templates of the site, and `codeatlas-ui template <name> --write` writes one into a SvelteKit or Astro app, with the page that shows it. Without `--write` it only reports, and a file of yours that differs is left alone unless you pass `--force`.
