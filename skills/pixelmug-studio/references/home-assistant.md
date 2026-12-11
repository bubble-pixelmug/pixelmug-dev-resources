# Home Assistant integrations

Choose the integration based on where the Home Assistant connection should run. Read the source example before adapting it. SDK 0.1.10 removed the former Home Assistant adapter from `@jeejio-bubble/bot`.

## Bot-side integration

Use `dev-resources/examples/bot-hass-websocket` for a Node.js Bot integration. It imports `BubbleBot` from `@jeejio-bubble/bot/sdk` and Home Assistant operations from the official `home-assistant-js-websocket` package. Its source shows long-lived token authentication, connection creation, state and service queries, service calls, and event subscriptions.

The example reads Home Assistant's URL, token, and selected entity from a local `bot/config.js`. Its package manifest excludes that config from deployment. For a new app, prefer Studio's secret environment variables for sensitive values unless the app has a specific per-user configuration flow. Keep Home Assistant credentials on the Bot.

## Device-side MPY integration

Use `dev-resources/examples/mpy-tutorial/examples/hass-local-dashboard` when MPY itself must connect directly to Home Assistant on the local network. The example uses `mps_websocket.ws_connect`, authenticates against `/api/websocket`, subscribes to selected entities, applies state diffs, sends keepalive pings, reconnects after transport failure, and calls a service from device interaction.

The example keeps the Home Assistant URL, token, and entity IDs in `hass_config.py`. This is a direct device-to-Home-Assistant connection. Check reachability and WebSocket support from the PixelMug's network before choosing this design. Treat the token as a secret and do not commit a populated config file.

## SDK and source of truth

Do not import or call the removed Home Assistant device adapter from the Bubble SDK. Use the official JS client for Bot-side code or the MicroPython WebSocket client and protocol used by the MPY example. Verify package names and callable APIs against the example source and installed package version. SDK 0.1.10's changelog records the adapter removal.
