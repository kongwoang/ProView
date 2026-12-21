# ProView · Browser demo

**[Open the sample classroom ↗](https://kongwoang.github.io/ProView/)**

Choose a role to explore a course. As **Instructor**, publish the draft grade for *Bicycle Rental Ledger*. Switch to **Student author** and open **My grade** to see what changed. As **Peer reviewer**, open a PDF and finish a review. Choose **Administrator** to explore accounts and course offerings.

Every tab starts with the same fictional classroom. Changes and selected PDFs live in memory until you refresh, close the tab or choose **Reset demo**. Use sample information only. No sign-in is required.

## Run locally

Serve this branch with any static HTTP server. The assets are already built.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

## Rebuild and check

The bundle uses the [ProView React components](https://github.com/kongwoang/ProView/tree/2231fd253ee22a27a8e6dbd025dac2531f1009f0/apps/web) from the pinned classroom revision. The build reads that checkout without editing it. Use Node.js 24 and pnpm 10.34.6. Run these commands from the `gh-pages` checkout.

```sh
git fetch origin demo
source_dir="$(mktemp -d)"
git archive 2231fd253ee22a27a8e6dbd025dac2531f1009f0 | tar -x -C "$source_dir"
(cd "$source_dir" && pnpm install --frozen-lockfile)
node src/build.mjs "$source_dir"

# With the static server running
(cd "$source_dir" && pnpm exec playwright install chromium)
node src/check.mjs "$source_dir" http://127.0.0.1:8080/
```

[The router](src/router.jsx) keeps deep links under the GitHub Pages project path. [The classroom](src/classroom) simulates actions over role-specific views from the project fixtures, with deadlines relative to the visit. The client loads local JSON, fonts and sample PDFs. There is no production API connection. Scheduling, permissions, notifications and grading are illustrative. This demo cannot be used for real assessments.

## Attribution

The ProView frontend derives from [OpenReview Web](https://github.com/openreview/openreview-web/tree/3548cc359a3c8e3048112d10de39f45c1f0e7cc9), copyright © 2019–2026 OpenReview. See the [adaptation notice](https://github.com/kongwoang/ProView/blob/2231fd253ee22a27a8e6dbd025dac2531f1009f0/apps/web/NOTICE.md) and [AGPL-3.0-or-later license](https://github.com/kongwoang/ProView/blob/2231fd253ee22a27a8e6dbd025dac2531f1009f0/apps/web/LICENSE.md). Browser-only adaptations are in [src](src) under the same license. ProView is an independent student project.
