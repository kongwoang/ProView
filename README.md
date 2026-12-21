<p align="center">
  <a href="https://proview.hoangpc.io.vn/demo">
    <img src="apps/web/public/brand/proview-icon.png" width="80" alt="ProView">
  </a>
</p>

<h1 align="center">ProView</h1>

<p align="center">Course projects, peer review and grading in one workspace.</p>

<p align="center">
  <a href="https://github.com/kongwoang/ProView/actions/workflows/ci.yml?query=branch%3Ademo"><img src="https://github.com/kongwoang/ProView/actions/workflows/ci.yml/badge.svg?branch=demo" alt="Build and tests"></a>
  <a href="package.json"><img src="https://img.shields.io/badge/Node.js-24-417E38?logo=nodedotjs&amp;logoColor=white" alt="Node.js 24"></a>
  <a href="apps/api/prisma/schema.prisma"><img src="https://img.shields.io/badge/PostgreSQL-17-336791?logo=postgresql&amp;logoColor=white" alt="PostgreSQL 17"></a>
</p>

<p align="center">
  <a href="https://proview.hoangpc.io.vn/demo"><strong>Try the demo</strong></a> ·
  <a href="#local-development">Local setup</a> ·
  <a href="docs/workflow.md">Workflow</a> ·
  <a href="docs/api.openapi.json">API</a>
</p>

ProView keeps each review, author response and grade tied to the PDF version the team submitted. Students can upload drafts as they work and choose which version to submit.

## Explore the demo

[Choose a role](https://proview.hoangpc.io.vn/demo) to open a temporary workspace with sample courses, reports and discussions. Switch roles to see the same project from another perspective.

| Role           | Try it                                                                |
| -------------- | --------------------------------------------------------------------- |
| Student author | Read two reviews and reply to each reviewer in the project forum.     |
| Peer reviewer  | Open an assigned PDF and finish a review with your group.             |
| Instructor     | Assign reviewers, check conflicts and publish a rubric-based grade.   |
| Administrator  | Browse the course catalog, manage accounts and inspect the audit log. |

The hosted site uses an [isolated classroom service](infra/classroom). For an empty installation with your own administrator, use [the final branch](https://github.com/kongwoang/ProView/tree/final).

## Local development

Use Node.js 24, pnpm 10.34.6 and Docker Compose for PostgreSQL. Local uploads go to `.data/files`.

```sh
git clone --branch demo https://github.com/kongwoang/ProView.git
cd ProView
cp .env.example .env
pnpm install --frozen-lockfile
docker compose up -d --wait postgres
pnpm db:generate
pnpm db:migrate
APP_ENV=local SEED_DEMO=true pnpm db:seed
pnpm dev
```

Open [localhost:3000](http://localhost:3000) and sign in as `student1`, `instructor` or `admin` with the local seed password `ProViewDemo!2026`. The one-click role picker requires the separate classroom service. The [interactive API docs](http://localhost:3001/api/docs) run on port 3001.

## Development

The [Next.js frontend](apps/web) calls the [NestJS API](apps/api) through `/api/v1`. PostgreSQL stores workflow history. The API serves private files from local storage or an S3-compatible bucket.

```sh
pnpm check       # Lint, type-check, test and build
pnpm api:check   # Compare the OpenAPI document and generated types with the API
```

[Architecture](docs/architecture.md) · [Permissions](docs/authorization.md) · [End-to-end tests](docs/testing.md) · [Backup and recovery](docs/backup-recovery.md)

## Attribution

The frontend adapts [OpenReview Web](https://github.com/openreview/openreview-web) under [AGPL-3.0-or-later](apps/web/LICENSE.md). See the [notice](apps/web/NOTICE.md) and [frontend source instructions](docs/frontend-source.md).
