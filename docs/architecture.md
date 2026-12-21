# Architecture

The browser uses one origin. Caddy routes `/api/*` to NestJS and other requests to Next.js. In development, Next.js proxies `/api/v1` to `PROVIEW_API_INTERNAL_URL`.

```mermaid
flowchart LR
    Browser -->|HTTPS| Edge[Cloudflare]
    Edge -->|Tunnel| Caddy
    Caddy -->|Pages| Web[Next.js]
    Caddy -->|/api/v1| API[NestJS]
    API -->|Prisma| DB[(PostgreSQL)]
    API -->|StorageService| Files[(Private PDFs)]
```

## Packages

| Layer           | Implementation                                                                                                     | Responsibility                                                                           |
| --------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| View            | [Routes](../apps/web/app), [features](../apps/web/features), [API client](../apps/web/lib/api)                     | Forms, navigation, session state and typed HTTP requests                                 |
| Control         | [NestJS modules](../apps/api/src/modules)                                                                          | Controllers validate requests. Services enforce permissions and coordinate transactions. |
| Model           | [Prisma schema](../apps/api/prisma/schema.prisma), [SQL migrations](../apps/api/prisma/migrations)                 | 38 entities, 16 enums, foreign keys and constraints on immutable records                 |
| Shared services | [Infrastructure](../apps/api/src/infrastructure), [domain providers](../apps/api/src/common/domain-core.module.ts) | Session checks, audit events, notifications and scheduled work                           |

The [OpenAPI contract](api.openapi.json) supplies the [generated transport types](../apps/web/lib/api/generated.ts). Run `pnpm build` and `pnpm api:generate` after changing an endpoint. Commit the contract and generated types together.

## Following a submission

1. An author uploads a PDF. The API validates its format and size, writes a private object and records a numbered version with its SHA-256 digest.
2. Submitting selects one version. Concurrent updates with a stale revision return HTTP 409. Reviewer assignments pin the selected version, review cycle and rubric revision.
3. The API checks [permissions](authorization.md) for each request, including file reads. Reviewers work on drafts. The author sees released reviews under the stage's identity and audience rules.
4. Grade publication checks the exact submitted version and any required similarity evidence. A transaction records the result, audit entry and notification event. A later release to the archive requires recorded permission from the author group.

See [workflow rules](workflow.md) for deadlines, conflicts, corrections and reopening.

## Classroom

The [classroom gateway](../infra/classroom) serves `/demo-api/v1` through a separate proxy route. Each visitor receives a temporary database and file directory. The gateway never mounts the main database or PDF volume. Use the [classroom setup](../infra/classroom/README.md) to enable this route on an HTTPS host.

## Deployment

The Compose production profile runs the web client, API and [Caddy](../infra/Caddyfile) alongside PostgreSQL. The API joins both the application and storage networks. The web client and Caddy have no database connection. With `STORAGE_DRIVER=local`, the API uses a dedicated `file-data` volume. An S3-compatible store is optional.

Start from `.env.example` and provision unique database and signing credentials before starting services. Set `APP_ENV=production`, `FRONTEND_URL` to the external HTTPS origin, `COOKIE_SECURE=true` and `ENABLE_API_DOCS=false`. Keep the tunnel credentials outside the repository. Point the HTTPS tunnel at the loopback proxy on port 8080.

```sh
export COMPOSE_PROFILES=production
docker compose build api web
docker compose up -d --wait postgres
docker compose run --rm api node scripts/prisma.cjs migrate deploy
docker compose up -d --wait api web proxy
```

On first installation, provide `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_DISPLAY_NAME` and `ADMIN_PASSWORD` through the operator's environment. Run the following once and then clear the credentials.

```sh
docker compose run --rm -e ADMIN_USERNAME -e ADMIN_EMAIL -e ADMIN_DISPLAY_NAME -e ADMIN_PASSWORD api node scripts/bootstrap-admin.cjs
curl --fail http://127.0.0.1:8080/api/v1/health/ready
```

Back up the database and its matching PDFs together. See [recovery instructions](backup-recovery.md).
