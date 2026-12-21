ARG API_IMAGE=proview-api:local

FROM python:3.13-slim-bookworm AS reports
WORKDIR /build
RUN pip install --no-cache-dir reportlab==5.1.3
COPY infra/classroom/reports.py ./infra/classroom/reports.py
RUN python infra/classroom/reports.py

FROM ${API_IMAGE}
WORKDIR /app/apps/api
COPY --from=reports --chown=node:node /build/apps/api/prisma/assets/classroom/ ./prisma/assets/classroom/
COPY --chown=node:node infra/classroom/gateway.cjs ./scripts/classroom.cjs
USER node
CMD ["node", "scripts/classroom.cjs"]
