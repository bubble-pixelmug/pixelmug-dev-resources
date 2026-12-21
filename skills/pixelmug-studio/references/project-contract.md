# Project contract

The generated directory is opened as a project root in PixelMug Studio.

```text
project/
├─ package.json
├─ package-lock.json
├─ bot/
│  └─ index.js              # required Bot entry
├─ webapp/                  # optional
│  ├─ index.html
│  ├─ package.json
│  └─ ...
└─ mpy/                     # optional
   ├─ __main__.py
   ├─ mps.json
   └─ ...
```

The root package must explicitly declare `@jeejio-bubble/bot`. The supplied templates use SDK 0.1.11. Studio supplies the Bot token and runtime settings without writing credentials into the project. Studio's local debugging command `/test-in-this-chat` selects the chat scope whose bound devices are available to that run.

Studio-managed runtime values include `BOT_TOKEN`, `BOT_API_BASE_URL`, `STUDIO_MPS_ID`, `STUDIO_MPS_VERSION`, `STUDIO_WEBAPP_URL`, and `STUDIO_BOT_PUBLIC_BASE_URL`. Bot ID is selected by Studio as run/deployment metadata. MPS upload credentials are handled by Studio's upload flow and are not an application Bot environment variable. Do not invent environment variable names for Studio-managed values. App-specific values belong in the Studio environment-variable settings. Names beginning with `STUDIO_` or `PIXELMUG_`, and other Studio-managed names, are reserved.

For WebApp projects, `webapp/package.json` must define `scripts.build`; Vite projects normally emit `webapp/dist/`.

For Bot HTTP APIs, declare fixed paths and methods in the root package's `pixelmug.botHttpRoutes`, and dynamic path prefixes in `pixelmug.botHttpRoutePrefixes`. Studio can host the WebApp and expose Bot routes on separate public origins. Use `STUDIO_WEBAPP_URL` when constructing the URL that opens the WebApp and `STUDIO_BOT_PUBLIC_BASE_URL` when constructing public Bot API URLs. Return complete Bot API URLs to clients when needed instead of deriving them from the WebApp's origin. See [runtime-configuration.md](runtime-configuration.md).

For data that must survive process restarts in deployment, use `PIXELMUG_DATA_DIR` as the persistent data directory supplied by the deployment runtime. Local development should fall back to a project-local data directory. An app-specific path such as a database filename override may take precedence. Keep runtime data and secrets out of deploy archives. See [runtime-configuration.md](runtime-configuration.md).

For MPY projects, `mps.json` must be a JSON object containing:

```json
{
  "name": "my-pixelmug-app",
  "version": "1.0.0",
  "description": "...",
  "dependencies": [{ "name": "micropyxel", "version": ">=1.0.0" }]
}
```

Do not include `debug/`, `dist/`, `node_modules/`, `.env`, tokens, or generated logs in a new project. Studio creates runtime records under `debug/` later.
