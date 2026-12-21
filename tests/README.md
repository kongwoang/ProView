# Running the tests

The `acceptance/` suites exercise the HTTP API. The `e2e/` scenarios drive Chromium, and `infra/` covers containers, offline operation and backup recovery. Unit tests live beside their applications.

Use a disposable PostgreSQL database and a separate file directory. The acceptance tests create users, change grades and publish reports. Stop any local ProView servers on ports 3000 and 3001.

Start with the dependencies and database service from the [quick start](../README.md#quick-start). The commands below create a fresh test database in the default Compose service. Choose another database name if `proview_test` already exists.

```sh
docker compose exec -T postgres createdb -U proview proview_test
export DATABASE_URL='postgresql://proview:proview_local@127.0.0.1:5432/proview_test?schema=public'
export APP_ENV=test STORAGE_DRIVER=local STORAGE_LOCAL_PATH=../../.data/test-files
export TEST_PASSWORD="$(openssl rand -hex 24)"
pnpm db:generate
pnpm db:migrate
pnpm test:fixtures
pnpm check
pnpm api:check
pnpm format:check
pnpm check:offline
pnpm test:constraints
pnpm exec playwright install chromium
pnpm test:acceptance
```

The fixtures require an empty database ending in `_test`, `APP_ENV=test` and a password generated for this run. The API image excludes the fixture code and test files.

The acceptance runner starts the built API and web server. It checks permissions, reviewer conflicts, feedback visibility and grading over HTTP, then runs the full course lifecycle in Chromium. Set `ACCEPTANCE_SUITE` to `courses`, `grading`, `feedback`, `reviews` or `browser` to run a single suite.

The [CI workflow](../.github/workflows/ci.yml) also exercises Docker Compose, private MinIO storage and [backup recovery](../docs/backup-recovery.md).
