# Studio runtime configuration

Read this reference when an application needs Bot credentials, app-specific environment variables, Bot HTTP routes, public service URLs, or persistent data.

## Select the local test chat

After starting a local debug run, send `/test-in-this-chat` from the account signed in to Studio in the Bubble private or group chat whose devices should be used. Studio scopes the active Bot run and device preparation to that chat. Sending the command in another chat switches the scope and stops the previous run's device sessions.

## Studio-managed values

Studio injects the following process environment variables in the local Bot run and declares the corresponding deployment runtime settings:

| Variable | Use |
| --- | --- |
| `BOT_TOKEN` | Authenticate the Bot with the Bubble API. |
| `BOT_API_BASE_URL` | Bubble Bot API endpoint. |
| `STUDIO_MPS_ID` | MPS identifier selected or assigned by Studio. |
| `STUDIO_MPS_VERSION` | MPS version selected or assigned by Studio. |
| `STUDIO_WEBAPP_URL` | Public URL used to open the WebApp. |
| `STUDIO_BOT_PUBLIC_BASE_URL` | Public base URL for Bot HTTP endpoints. |

The Bot ID is carried in Studio run and deployment metadata, rather than exposed as a Bot process environment variable in the current Studio source. MPS upload credentials are used by Studio's upload operation and are not injected as an application Bot variable. Do not read guessed `BOT_ID` or MPS token variables from `process.env`.

Studio supplies `BOT_TOKEN` and `BOT_API_BASE_URL` in the local run and release environment. The local MPS ID and version default to `local-debug` and `local` if a run does not provide specific values. The WebApp and Bot public URLs are set by Studio for local debugging. Deployment services supply their corresponding declared runtime values.

## App-specific environment variables

Use the Studio project's environment-variable UI for values specific to the app, such as a service API key, location, or feature setting. Read them in the Bot with `process.env.NAME`. Mark secret values as secrets in Studio so they are redacted from captured output. Studio manages Bot variables and reserves `STUDIO_*` and `PIXELMUG_*` prefixes. In particular, do not add `PIXELMUG_DATA_DIR` as an app setting.

```js
const city = process.env.WEATHER_CITY || "Shanghai";
const apiKey = process.env.WEATHER_API_KEY;
if (!apiKey) throw new Error("WEATHER_API_KEY is required");
```

Do not put runtime credentials in source files or commit local environment files. A checked-in `config.example` may show non-secret shape only.

## Bot HTTP route declarations

Declare Bot routes in the root project's `package.json`, so Studio's local gateway and deployment runtime can forward matching requests to the Bot.

Use `botHttpRoutes` for fixed paths:

```json
{
  "pixelmug": {
    "botHttpRoutes": {
      "/mps/pair/complete": "POST",
      "/mps/events": "GET"
    }
  }
}
```

Use `botHttpRoutePrefixes` for an API with dynamic path segments:

```json
{
  "pixelmug": {
    "botHttpRoutePrefixes": {
      "/mps/voice-note/audio/": ["GET", "HEAD"]
    }
  }
}
```

Declare only methods and paths the Bot handles. The route declaration enables forwarding. The Bot still validates authentication, request data, and ownership.

## Separate WebApp and Bot service URLs

The WebApp host and Bot HTTP service may use different public origins. Use `STUDIO_WEBAPP_URL` to construct the link that opens the WebApp. Use `STUDIO_BOT_PUBLIC_BASE_URL` to construct callback, upload, polling, playback, or other public Bot API URLs. Return the complete Bot URL to the WebApp or device when the client needs it. Do not infer the Bot origin from `window.location.origin`.

```js
const webAppUrl = new URL(requiredEnv("STUDIO_WEBAPP_URL"));
const botPublicBaseUrl = new URL(requiredEnv("STUDIO_BOT_PUBLIC_BASE_URL"));
```

If the WebApp calls a Bot endpoint directly, use the Bot origin returned by the Bot or provided through an explicit, supported runtime configuration. Account for CORS when the two origins differ.

## Persistent Bot data

Use `PIXELMUG_DATA_DIR` as the deployment runtime's persistent directory for databases, uploaded files, and other data that must survive a Bot process restart. During local debugging, fall back to a project-local data directory. Keep source and deploy archives free of generated runtime data.

```js
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const dataDirectory = process.env.PIXELMUG_DATA_DIR
  || fileURLToPath(new URL("./data/", import.meta.url));
const databasePath = process.env.APP_DATABASE_PATH
  || join(dataDirectory, "app.sqlite");
```

An application-specific database path may override the default filename. Create the selected data directory before opening files. Add local data directories and their database sidecar files to the project deploy exclusions.
