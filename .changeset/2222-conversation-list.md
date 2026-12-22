---
"@codeatlasdev/ui": minor
---

A conversation list is `FeedList selectable` with `ConversationItem` rows: the row draws itself without a button inside the option, typeahead reads the name and not the avatar's initials, and `height="100%"` fills the pane (#2222).

`Screen kind="master-detail"`: a line divides the list from the detail, `unselected` stands in the middle of the pane, and on a phone the primary button keeps its margin. A page header with only a title puts it on the centre line of the actions. An unread `ConversationItem` keeps its name in the text colour (#2222).

`enhanceForm`: `validateOn: "blur"` shows the message of a wrong value when the person leaves the field, `errorMessage(body, status)` replaces the server's text with the page's, and the submit buttons are `aria-disabled` while it sends (#2221).

`styles/static-form.css` and `styles/static-reveal.css` bring the static form and `ca-mk-reveal` without the rest of `static.css`, which still includes both (#2221).
