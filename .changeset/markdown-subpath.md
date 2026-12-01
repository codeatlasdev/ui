---
"@codeatlasdev/ui": minor
---

New subpath `@codeatlasdev/ui/markdown` with `Markdown` and `HtmlContent`. `Markdown` renders text a person or a model wrote without ever building HTML: raw HTML in the source (`<script>`, `<img onerror>`) shows as text, images are dropped, and a link gets an `href` only for http(s), `mailto:` or a relative path (`javascript:` and `data:` never reach the DOM); external links open with `rel="noopener noreferrer nofollow"`. `streaming` closes what an unfinished reply leaves open (a code fence, `**bold`, a half-written link, a table before its separator row) so the page shows the finished shape from the first chunk, and a new chunk redraws only the last block. Code blocks are `CodeSnippet`s with their copy button (optional peer `shiki`, no new dependency). `HtmlContent` renders trusted HTML in the prose typography.
