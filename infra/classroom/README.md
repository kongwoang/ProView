# Classroom demo

The optional `/demo` page lets a visitor switch between four sample accounts. Each workspace gets a separate PostgreSQL database, API process, signing key and file directory. Resetting the demo or reaching the two-hour limit discards the workspace.

## Hosting

Use a dedicated Docker environment. The gateway recreates `pv_demo_*` databases on startup and needs its own disposable PostgreSQL server. Keep production volumes and credentials separate.

1. From the repository root, set `export CLASSROOM_ORIGIN=https://your-host.example` to the browser origin, without a trailing slash.
2. Run `bash infra/classroom/start.sh` to build the API and gateway and start the isolated containers. To reuse an API image built from this checkout, set `API_IMAGE` first.
3. Build the web image with `--build-arg NEXT_PUBLIC_CLASSROOM_DEMO=true` using `infra/web.Dockerfile`.
4. Connect the HTTPS proxy to the `proview-classroom-edge` network. Route `/demo-api/v1/*` to `classroom:3400` before the web fallback. See [the Caddy snippet](route.caddy). Keep `/api/v1/*` on the main API.
5. Run `node tests/infra/classroom.cjs` against that origin. The test opens a workspace, checks all four roles and resets it.

The demo password is public and works only with the isolated demo accounts. The local development seed uses separate credentials.

## Sample reports

The classroom image builds the PDF versions and project metadata from [reports.py](reports.py) in a separate Python stage. Only the resulting files are copied into the gateway image. Local development with the standard seed needs no Python installation.

To regenerate the classroom assets outside Docker, install ReportLab 5.1.3 and run `python3 infra/classroom/reports.py`. The generated `apps/api/prisma/assets/classroom/` directory is ignored by Git.
