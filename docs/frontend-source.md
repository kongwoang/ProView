# Building the ProView frontend source

The running frontend offers its source without a GitHub account at
`/source/frontend.tar.gz`, the GNU AGPL license at `/source/LICENSE.txt`, and
archive/file SHA-256 checksums at `/source/manifest.json`. The archive is generated
from the same source tree before every frontend build.

Extract the archive into a new directory. Install Node.js 24.21.0 and pnpm 10.34.6,
then run from that directory:

```sh
pnpm install --frozen-lockfile
PROVIEW_API_INTERNAL_URL=http://127.0.0.1:3001 pnpm --filter @proview/web build
pnpm --filter @proview/web start
```

The frontend runs on port 3000. Its browser API calls use `/api/v1`; Next.js proxies
them to `PROVIEW_API_INTERNAL_URL`. Supply a compatible ProView REST service to
use authenticated academic workflows. The extracted frontend can be built and
its public pages viewed without the backend or production data. No backend
source, environment credentials, database dumps, private PDFs or runtime files
are included. Root workspace metadata and shared lint configuration are retained
to install the exact dependencies; root commands targeting the absent API are
not frontend build commands.

`SOURCE-FILES.json` lists the checksums of the source inputs. Rebuilding the frontend regenerates the source offer. Deploy the archive and its manifest alongside the matching application.

## OpenReview attribution

The frontend adapts [OpenReview Web 1.15.38](https://github.com/openreview/openreview-web/tree/3548cc359a3c8e3048112d10de39f45c1f0e7cc9), imported on 2026-10-07 in `0843010`. Copyright © 2019–2026 OpenReview. See the [notice](../apps/web/NOTICE.md) and [AGPL-3.0-or-later license](../apps/web/LICENSE.md).

Next.js serves the shell. ProView uses its own NestJS API, account system and course permissions. The browser keeps access tokens in memory and refreshes them with an HttpOnly cookie. Account changes clear cached private queries. All fonts, Markdown and math rendering assets are served locally.

### Adapted components

Destination paths are relative to `apps/web` unless shown in full.

| Upstream source                                                                                  | ProView destination                                                     | Changes                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/layout.js`, Next App Router organization                                                    | `apps/web/app/layout.tsx`, route groups                                 | Retain React/Next structure, replace metadata, providers, navigation and styling; no remote font or analytics fetch                                                         |
| `next.config.js`                                                                                 | `apps/web/next.config.js`                                               | Retain Next configuration; same-origin API rewrite, security headers, standalone output; remove OpenReview env exports and Git-dependent build ID                           |
| `components/LoadingSpinner.js`                                                                   | `components/upstream/LoadingSpinner.tsx`                                | Typed props, accessible live status, retained five-bar presentation                                                                                                         |
| `components/SpinnerButton.js`                                                                    | `components/upstream/SpinnerButton.tsx`                                 | Typed native button props, actual form submit type, busy/disabled behavior                                                                                                  |
| `components/Alert.js`                                                                            | `components/upstream/Alert.tsx`                                         | Replace Bootstrap/jQuery dismissal with React state; semantic error/status roles                                                                                            |
| `components/Table.js`                                                                            | `components/upstream/Table.tsx`                                         | Typed columns, caption and responsive overflow                                                                                                                              |
| `components/PaginationLinks.js`                                                                  | `components/upstream/PaginationLinks.tsx`                               | Retain bounded numbered window/count logic; native buttons and accessible current-page state; remove query-string dependency                                                |
| `styles/global.scss` spinner rules                                                               | `app/globals.css`                                                       | Retain animation with ProView colors and reduced-motion support                                                                                                             |
| `components/Note.js`, `components/forum/ForumNote.js`                                            | Submission/review feature presentation                                  | Use submission title/identity/status metadata, explicit versions and threaded evidence layout; replace generic Note/Invitation orchestration                                |
| `components/Nav*.js`, `styles/legacy/nav.scss`                                                   | `components/app-shell.tsx`                                              | Single top bar with search, Notifications badge, Tasks and a user dropdown (Profile, Security settings, Sign out); ProView brand and slate header retained                  |
| `components/Banner.js`                                                                           | `components/banner.tsx`                                                 | Gray banner with the default slogan or a Go to/Back to link set by each page through React context                                                                          |
| `app/page.js` (Home), `app/tasks/page.js`, `components/TaskList.js`                              | `features/dashboard.tsx`, `features/tasks.tsx`                          | Your Active Consoles, Open for Submissions and Active Courses columns; per-course task accordion built from ProView deadlines and assignments                               |
| `components/VenueHeader.js`, `components/BasicHeader.js`, `components/Tabs.js`                   | `features/courses.tsx`, `features/submissions.tsx`, `components/ui.tsx` | Course homepage header with icon metadata and Your Consoles tab; console page headers and nav-tabs                                                                          |
| `components/webfield/AuthorConsole.js`, `ReviewerConsole.js`                                     | `features/submissions.tsx`, `features/reviews.tsx`                      | Author/Reviewer Console tables and task tabs over ProView projects, stages and review assignments                                                                           |
| `app/notifications/page.js`, `app/profile/page.js`                                               | `features/account.tsx`                                                  | Inbox/message-table notifications and profile sections with Security settings and Academic History                                                                          |
| `components/NoteContent.js`, `components/EditorComponentHeader.js`, `components/ErrorDisplay.js` | `features/forum-markdown.tsx`, `components/ui.tsx`, `app/not-found.tsx` | Labelled Markdown note fields, required-field editor headers with descriptions before inputs, and 403/404 error displays                                                    |
| `styles/global.scss`, `styles/components.scss`, Bootstrap 3 rules                                | `app/globals.css`                                                       | Typography, buttons, forms, tables, labels, tabs, pagination, due-date and console styles rewritten as plain CSS; glyphicons replaced by inline SVG (`components/icon.tsx`) |
| `LICENSE.md`                                                                                     | `apps/web/LICENSE.md`                                                   | Unmodified                                                                                                                                                                  |

## Fonts and branding

The ProView icon and wordmark belong to the project. [Montserrat](https://github.com/google/fonts/tree/main/ofl/montserrat) supplies the wordmark. [Noto Sans](https://github.com/google/fonts/tree/main/ofl/notosans) supplies the interface. Both are self-hosted under the SIL Open Font License 1.1.

- [Montserrat license](../apps/web/public/brand/Montserrat-OFL.txt) · Variable font from Google Fonts blob `c97aca18592834d8706549c279cb8d5ac5d85f69`.
- [Noto Sans license](../apps/web/public/fonts/NotoSans-OFL.txt) · The normal and italic WOFF2 subsets preserve Latin and Vietnamese characters. FontTools 4.66.1 and Brotli 1.2.0 fixed the width axis at 100 and retained the variable weight axis.
