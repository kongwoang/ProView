# The API image contains the same compiled NestJS app, Prisma client and tsx.
ARG API_IMAGE=proview-api:local
FROM ${API_IMAGE}
WORKDIR /app/apps/api
COPY --chown=node:node apps/api/prisma/ ./prisma/
COPY --chown=node:node infra/classroom/gateway.cjs ./scripts/classroom.cjs
USER node
CMD ["node","scripts/classroom.cjs"]
