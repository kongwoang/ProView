# OpenReview attribution

The ProView frontend is derived from the official OpenReview Web application.

Copyright © 2019–2026 OpenReview. Licensed under AGPL-3.0-or-later; see
[LICENSE.md](LICENSE.md). Upstream commit:
`3548cc359a3c8e3048112d10de39f45c1f0e7cc9`.

ProView changes made from 2026-10-07: course-project workflows, local account
authentication and API transport, accessible components, branding, navigation,
and removal of conference services. Detailed provenance and modifications are in
`docs/upstream-openreview.md` and `docs/openreview-adaptation.md` at the repository root.

Corresponding frontend source: `/source/frontend.tar.gz` on the running service,
with build instructions in `docs/frontend-source.md` inside the archive.
Development repository: https://github.com/kongwoang/ProView (access may be restricted).
Operators must provide the source corresponding to the version they run,
including local modifications.

The course forum and rebuttal editor adapt the pinned upstream ForumNote, ForumReply, FilterForm, MarkdownPreviewTab and Forum.module.scss layouts to authenticated ProView submissions and per-review responses.

The navigation bar, banner, homepage consoles, tasks, Author/Reviewer consoles, venue header, notifications inbox, profile sections, note content, editor field headers, error display and pagination adapt the corresponding upstream components and styles (Nav, Banner, Home, TaskList, AuthorConsole, ReviewerConsole, VenueHeader, BasicHeader, Tabs, NoteContent, EditorComponentHeader, ErrorDisplay, PaginationLinks; global.scss and Bootstrap 3 rules) to ProView data. Glyphicons are replaced by inline SVG icons.
