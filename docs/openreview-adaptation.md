# ProView frontend adaptation

## Runtime architecture

The frontend retains the OpenReview React/Next.js App Router starting point, pinned at `3548cc359a3c8e3048112d10de39f45c1f0e7cc9`. Next serves the public shell and static assets. Each browser session owns an API client and React Query client. Calls use `/api/v1`, proxied to the private NestJS origin with `PROVIEW_API_INTERNAL_URL` (local default `http://127.0.0.1:3001`). No service account or backend secret is bundled.

Private resources are loaded on the client with a memory-only Bearer access token. Refresh uses an HttpOnly cookie. Refresh is single-flight, requests retry once after 401, and responses from a previous session epoch are discarded. Logout/account changes cancel and clear private queries. A BroadcastChannel invalidates signed-out sessions across tabs. Server-rendered HTML and React server-component payloads contain the shell, not private backend DTOs. Backend authorization remains authoritative.

The entire OpenReview API/auth provider graph has been removed. No API compatibility model of Notes, Invitations or conferences exists. Frontend transport types are public shapes; no Prisma models are imported. Reviewer identities are a named/anonymous union, and anonymity is enforced by backend projection before the browser receives data.

## Navigation and review

The dashboard groups tasks by course and links to the author, reviewer and instructor consoles. Course pages expose milestones and role-specific tools. The submission forum displays the submitted PDF alongside reviews, responses and discussion. Markdown and math rendering run locally.

The [adaptation inventory](upstream-openreview.md) maps components and styles to their upstream sources. ProView serves its own [branding and fonts](branding.md).

## Component and API conventions

- `useSession()` exposes the authenticated user and per-session API client.
- `queryKeys.resource(user.id, resource, ...context)` scopes cached data by account and resource.
- REST errors expose `code`, `message`, optional field errors and request ID. `409` has an explicit reload/conflict state; form state is not silently overwritten.
- `PageHeader`, `Section`, `Field`, `EmptyState`, `ErrorState` and adapted leaf components supply common states.
- Native forms, visible labels, focus indicators, reduced-motion treatment and responsive CSS replace legacy Bootstrap/jQuery behaviors.
- PDFs are fetched with an authorized binary request, never token query parameters or public storage keys. Components must revoke object URLs on changes/unmount.
- No analytics, external font, script CDN, Turnstile, payment integration or OpenReview runtime endpoint is required. Attribution links are explicit user navigation only.
