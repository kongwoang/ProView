<p align="center">
  <img src="apps/web/public/brand/proview-icon.png" width="80" alt="ProView">
</p>

<h1 align="center">ProView</h1>

<p align="center">Course projects, peer review and grading in one workspace.</p>

<p align="center">
  <a href="https://github.com/kongwoang/ProView/actions/workflows/ci.yml?query=branch%3Afinal"><img src="https://github.com/kongwoang/ProView/actions/workflows/ci.yml/badge.svg?branch=final" alt="Build and tests"></a>
  <a href="package.json"><img src="https://img.shields.io/badge/Node.js-24-417E38?logo=nodedotjs&amp;logoColor=white" alt="Node.js 24"></a>
  <a href="apps/api/prisma/schema.prisma"><img src="https://img.shields.io/badge/PostgreSQL-17-336791?logo=postgresql&amp;logoColor=white" alt="PostgreSQL 17"></a>
</p>

<p align="center">
  <a href="#quick-start"><strong>Quick start</strong></a> ·
  <a href="docs/architecture.md">Architecture</a> ·
  <a href="docs/workflow.md">Workflow</a> ·
  <a href="docs/api.openapi.json">API</a>
</p>

ProView helps instructors run project courses from the first proposal to the final grade. Every review and grade stays linked to the exact PDF version the team submitted.

- **Organize a course.** Import a roster, form project groups and set deadlines by stage.
- **Submit work.** Upload revisions, compare version history and choose which PDF to submit.
- **Run peer review.** Assign reviewers, resolve conflicts and collect comments or rubric scores. Teams can respond to each review in the project forum.
- **Publish results.** Record similarity checks, grade against a rubric and share approved reports with later cohorts.

## Quick start

Use Node.js 24, pnpm 10.34.6 and Docker Compose for PostgreSQL. Run these commands in Bash or Zsh.

```sh
git clone --branch final https://github.com/kongwoang/ProView.git
cd ProView
cp .env.example .env
pnpm install --frozen-lockfile
docker compose up -d --wait postgres
pnpm db:generate
pnpm db:migrate
```

Create the first administrator. Replace the email and display name, then enter a password of at least 12 characters when prompted.

```sh
printf 'Administrator password: '
read -rs ADMIN_PASSWORD
printf '\n'
ADMIN_USERNAME=admin ADMIN_EMAIL=admin@example.org ADMIN_DISPLAY_NAME="Course Admin" \
  ADMIN_PASSWORD="$ADMIN_PASSWORD" pnpm admin:bootstrap
unset ADMIN_PASSWORD
pnpm dev
```

Sign in at [localhost:3000](http://localhost:3000) as `admin`. Create instructor and student accounts under **User Accounts**, then add a course to **Course Catalog**. An instructor can open the first offering and enroll students.

## Development

The [Next.js frontend](apps/web) calls the [NestJS API](apps/api) through `/api/v1`. [Prisma](apps/api/prisma/schema.prisma) maps the domain model to PostgreSQL. The API serves PDFs from private storage.

```sh
pnpm check       # Lint, type-check, test and build
pnpm api:check   # Check the OpenAPI document and generated types
```

[Local API docs](http://localhost:3001/api/docs) · [Permissions](docs/authorization.md) · [Testing](docs/testing.md) · [Deployment](docs/architecture.md#deployment) · [Backups](docs/backup-recovery.md)

## Attribution

The frontend adapts [OpenReview Web](https://github.com/openreview/openreview-web) under [AGPL-3.0-or-later](apps/web/LICENSE.md). See the [notice](apps/web/NOTICE.md) and [frontend source instructions](docs/frontend-source.md).
