#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/../.."
test -f infra/classroom/gateway.cjs
image=${CLASSROOM_GATEWAY_IMAGE:-proview-classroom:local}
if [[ -z "${API_IMAGE:-}" ]]; then
  API_IMAGE=proview-api:local
  docker build -t "$API_IMAGE" -f infra/api.Dockerfile .
fi
docker build --build-arg API_IMAGE="$API_IMAGE" -t "$image" -f infra/classroom/Dockerfile .
for n in proview-classroom-db proview-classroom-edge; do
  docker network inspect "$n" >/dev/null 2>&1 || docker network create --internal "$n"
done
mkdir -p .runtime/secrets
secret=.runtime/secrets/classroom.env
if ! test -e "$secret"; then
  printf 'POSTGRES_PASSWORD=%s\nPOSTGRES_DB=pv_demo_base\n' "$(openssl rand -hex 32)" >"$secret"
fi
run=(docker run -d --label app=proview-classroom --log-opt max-size=5m --log-opt max-file=2 --restart unless-stopped --env-file "$secret" --network proview-classroom-db)
if ! docker container inspect proview-classroom-db >/dev/null 2>&1; then
  "${run[@]}" --name proview-classroom-db --network-alias demo-db --cpus=1.5 --memory=1700m \
    --tmpfs /var/lib/postgresql/data:rw,size=1000m --health-cmd='pg_isready -U postgres -d pv_demo_base' --health-interval=15s postgres:17.10-bookworm
fi
for i in {1..30}; do docker exec proview-classroom-db pg_isready -h 127.0.0.1 -U postgres -d pv_demo_base && break; sleep 1; done
"${run[@]}" --name proview-classroom -e CLASSROOM_ORIGIN --cpus=3 --memory=3400m --init --tmpfs /sandbox:rw,size=600m,uid=1000,gid=1000,mode=0700 \
  --health-cmd='node -e "fetch(\"http://127.0.0.1:3400/ready\").then(r=>process.exit(r.ok?0:1))"' --health-interval=25s --health-start-period=45s "$image"
docker network connect --alias classroom proview-classroom-edge proview-classroom
