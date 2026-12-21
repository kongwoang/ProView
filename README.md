<p align="center">
  <a href="https://proview.hoangpc.io.vn/"><img src="docs/proview.webp" width="100%" alt="ProView — Peer review for course projects"></a>
</p>

<p align="center">
  <a href="https://proview.hoangpc.io.vn/"><strong>Live site ↗</strong></a> &nbsp;·&nbsp;
  <a href="#quick-start">Quick start</a> &nbsp;·&nbsp;
  <a href="docs/architecture.md">Docs</a>
</p>

<p align="center">
  <a href="apps/web"><img src="https://img.shields.io/badge/Next.js-15-067FAD?logo=nextdotjs&amp;logoColor=white&amp;labelColor=18284A" height="19" alt="Next.js 15"></a>
  <a href="apps/web/package.json"><img src="https://img.shields.io/badge/React-19-126CD6?logo=react&amp;logoColor=white&amp;labelColor=18284A" height="19" alt="React 19"></a>
  <a href="apps/tsconfig.base.json"><img src="https://img.shields.io/badge/TypeScript-5.9-3558DA?logo=typescript&amp;logoColor=white&amp;labelColor=18284A" height="19" alt="TypeScript 5.9"></a>
  <a href="apps/api"><img src="https://img.shields.io/badge/NestJS-11-5749DA?logo=nestjs&amp;logoColor=white&amp;labelColor=18284A" height="19" alt="NestJS 11"></a>
  <a href="docker-compose.yml"><img src="https://img.shields.io/badge/Postgres-17-7040D1?logo=postgresql&amp;logoColor=white&amp;labelColor=18284A" height="19" alt="PostgreSQL 17"></a>
  <a href="apps/api/prisma/schema.prisma"><img src="https://img.shields.io/badge/Prisma-6-873BC3?logo=prisma&amp;logoColor=white&amp;labelColor=18284A" height="19" alt="Prisma 6"></a>
  <br>
  <a href="package.json"><img src="https://img.shields.io/badge/Node-24-067FAD?logo=nodedotjs&amp;logoColor=white&amp;labelColor=18284A" height="19" alt="Node.js 24"></a>
  <a href="pnpm-workspace.yaml"><img src="https://img.shields.io/badge/pnpm-10-126CD6?logo=pnpm&amp;logoColor=white&amp;labelColor=18284A" height="19" alt="pnpm 10"></a>
  <a href="docs/architecture.md#deployment"><img src="https://img.shields.io/badge/Docker-Compose-3558DA?logo=docker&amp;logoColor=white&amp;labelColor=18284A" height="19" alt="Docker Compose"></a>
  <a href="docs/api.openapi.json"><img src="https://img.shields.io/badge/OpenAPI-3.0-5749DA?logo=openapiinitiative&amp;logoColor=white&amp;labelColor=18284A" height="19" alt="OpenAPI 3.0"></a>
  <a href="infra/Caddyfile"><img src="https://img.shields.io/badge/Caddy-2-7040D1?logo=caddy&amp;logoColor=white&amp;labelColor=18284A" height="19" alt="Caddy 2"></a>
  <a href="https://github.com/kongwoang/ProView/actions/workflows/ci.yml?query=branch%3Afinal"><img src="https://img.shields.io/github/actions/workflow/status/kongwoang/ProView/ci.yml?branch=final&amp;label=CI&amp;logo=githubactions&amp;logoColor=white&amp;labelColor=18284A" height="19" alt="Build and tests on final"></a>
</p>

**ProView** helps instructors run project courses from proposal to final grade. Every review, author response and grade stays linked to the exact PDF the team submitted.

| Stage           | Workflow                                                                        |
| :-------------- | :------------------------------------------------------------------------------ |
| **Setup**       | Instructors import a roster, form teams and set deadlines.                      |
| **Submission**  | Teams upload drafts and choose which PDF version to submit.                     |
| **Peer review** | Instructors check for conflicts and assign reviewers. Teams reply in the forum. |
| **Grading**     | Instructors record similarity checks and publish rubric scores.                 |
| **Archive**     | With the authors’ permission, instructors share reports with future classes.    |

## Quick start

Use **Node.js 24** (≥ 24.11), **pnpm 10.34.6** and **Docker Compose**. Run these commands in Bash or Zsh.

### 1. Prepare the database

```sh
git clone https://github.com/kongwoang/ProView.git
cd ProView
cp .env.example .env
pnpm install --frozen-lockfile
docker compose up -d --wait postgres
pnpm db:generate
pnpm db:migrate
```

### 2. Create the first administrator

Replace the email and display name, then enter a password of 12–256 characters when prompted.

```sh
printf 'Administrator password: '
read -rs ADMIN_PASSWORD
printf '\n'
ADMIN_USERNAME=admin ADMIN_EMAIL=admin@example.org \
  ADMIN_DISPLAY_NAME="Course Admin" ADMIN_PASSWORD="$ADMIN_PASSWORD" \
  pnpm admin:bootstrap
unset ADMIN_PASSWORD
```

### 3. Start ProView

```sh
pnpm dev
```

Sign in at [localhost:3000](http://localhost:3000) as `admin`. Add instructors and students under **User Accounts**, then create a course in **Course Catalog**. An instructor can now open an offering and enroll students.

## Developer guide

The [Next.js frontend](apps/web) calls the [NestJS API](apps/api) at `/api/v1`. The API uses [Prisma](apps/api/prisma/schema.prisma) to store review history in PostgreSQL and serves PDFs from private storage.

```sh
pnpm check       # Lint, type-check, test and build
pnpm api:check   # Verify OpenAPI and generated types
```

| Topic       | Resources                                                                                                  |
| :---------- | :--------------------------------------------------------------------------------------------------------- |
| **Design**  | [Architecture](docs/architecture.md) · [Workflow](docs/workflow.md) · [Permissions](docs/authorization.md) |
| **Code**    | [Local API docs](http://localhost:3001/api/docs) · [OpenAPI](docs/api.openapi.json) · [Testing](tests)     |
| **Hosting** | [Deployment](docs/architecture.md#deployment) · [Backup and recovery](docs/backup-recovery.md)             |

## Attribution

The frontend adapts [OpenReview Web](https://github.com/openreview/openreview-web) under [AGPL-3.0-or-later](apps/web/LICENSE.md). See the [notice](apps/web/NOTICE.md) and [frontend source instructions](docs/frontend-source.md).
