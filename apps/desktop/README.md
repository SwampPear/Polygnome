# Desktop app

## Dev

From repo root:

```sh
npm --prefix apps/desktop run dev
```

This runs the web dev server and launches Electron pointing at `http://app.lvh.me:3000`.
If port 3000 is busy, it auto-picks the next available port.
Override with `WEB_DEV_URL` or `WEB_HOST`/`WEB_PORT` if needed.

## Build

From repo root:

```sh
npm --prefix apps/desktop run build
```

Build output lands in `apps/desktop/release`.

## Troubleshooting

- Blank window: ensure the web dev server is running and reachable at `http://app.lvh.me:3000`.
- Port conflicts: stop other services using port 3000 or edit the web dev script to use a different port.
- Missing Next output: confirm `frontend/next.config.ts` includes `output: 'standalone'` and rerun `npm --prefix frontend run build`.
