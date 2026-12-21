#!/usr/bin/env bash
set -euo pipefail
if [[ -f .env ]]; then
  echo 'Container verification requires a clean checkout without an existing .env.' >&2
  exit 1
fi
PROVIEW_VERIFY_PROJECT="proview_verify_$(date +%s)_$$"
mkdir -p test-results
cleanup() {
  docker compose -p "$PROVIEW_VERIFY_PROJECT" --profile production logs --no-color > test-results/containers.log 2>&1 || true
  docker compose -p "$PROVIEW_VERIFY_PROJECT" --profile production down --volumes --remove-orphans > /dev/null 2>&1 || true
  rm -f .env
}
trap cleanup EXIT
cat > .env <<'ENV'
NODE_ENV=production
APP_ENV=test
PORT=3001
POSTGRES_USER=proview
POSTGRES_PASSWORD=container_test
POSTGRES_DB=proview_test
DATABASE_URL=postgresql://proview:container_test@127.0.0.1:5432/proview_test?schema=public
JWT_ACCESS_SECRET=container-test-only-private-verification-key-12345678901234567890
FRONTEND_URL=http://localhost:8080
COOKIE_SECURE=false
ENABLE_API_DOCS=false
STORAGE_DRIVER=s3
STORAGE_LOCAL_PATH=/app/.data/files
MAX_UPLOAD_BYTES=20971520
S3_ENDPOINT=http://minio:9000
S3_REGION=us-east-1
S3_BUCKET=proview-private
S3_ACCESS_KEY_ID=proview_storage
S3_SECRET_ACCESS_KEY=container_test_storage_password
S3_FORCE_PATH_STYLE=true
MINIO_ROOT_USER=proview_storage
MINIO_ROOT_PASSWORD=container_test_storage_password
LOCAL_PROXY_PORT=8080
ENV
compose() { docker compose -p "$PROVIEW_VERIFY_PROJECT" --profile production "$@"; }
compose config --quiet
compose build api web minio minio-init
compose up -d --wait postgres minio
compose run --rm minio-init
compose run --rm api node scripts/prisma.cjs migrate deploy
export TEST_PASSWORD
TEST_PASSWORD=$(openssl rand -hex 24)
# Mount test inputs only for this one-off setup container.
for attempt in 1 2; do
  compose run --rm -e TEST_PASSWORD -v "$PWD/apps/api/test:/app/apps/api/test:ro" api node --import tsx test/fixtures.ts
done
compose up -d --wait api web proxy
export SMOKE_API_URL=http://127.0.0.1:8080
export API_TEST_URL=http://127.0.0.1:8080/api/v1
export FRONTEND_URL=http://localhost:8080
export WEB_TEST_URL=http://localhost:8080
export APP_ENV=test
export DATABASE_URL=postgresql://proview:container_test@127.0.0.1:5432/proview_test?schema=public
node scripts/acceptance-courses-submissions.mjs
compose restart api
compose up -d --wait api
node scripts/acceptance-auth-grading-archive.mjs
compose restart api
compose up -d --wait api
RUN_HTTP_TESTS=true pnpm --filter @proview/api exec node --import tsx --test test/review-http.test.ts
compose restart api
compose up -d --wait api
pnpm exec playwright test --grep-invert '@lifecycle|instructor saves and publishes a grade' --output=test-results/focused
compose restart api
compose up -d --wait api
pnpm exec playwright test --grep 'instructor saves and publishes a grade' --output=test-results/focused-grading
compose restart api
compose up -d --wait api
pnpm exec playwright test --grep '@lifecycle' --output=test-results/lifecycle
PROVIEW_VERIFY_PRIVATE_STATUS=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:9000/proview-private/fixtures/active-group-1-submission-1-v1.pdf)
[[ "$PROVIEW_VERIFY_PRIVATE_STATUS" == 403 ]]
# Freeze workers and writes during the recovery comparison; use a new DB/bucket.
compose stop proxy web api
export BACKUP_POSTGRES_CONTAINER
BACKUP_POSTGRES_CONTAINER=$(compose ps -q postgres)
export STORAGE_DRIVER=s3
export S3_ENDPOINT=http://127.0.0.1:9000
export S3_REGION=us-east-1
export S3_BUCKET=proview-private
export S3_ACCESS_KEY_ID=proview_storage
export S3_SECRET_ACCESS_KEY=container_test_storage_password
export S3_FORCE_PATH_STYLE=true
pnpm test:backup
echo 'PASS production API/web/PostgreSQL/Caddy/MinIO containers, S3 PDFs and denied anonymous object access.'
