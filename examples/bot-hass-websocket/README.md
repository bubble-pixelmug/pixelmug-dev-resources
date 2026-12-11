# Home Assistant LAN Bot with the official WebSocket client

This Bot uses Home Assistant's [official JavaScript client](https://github.com/home-assistant/home-assistant-js-websocket) to read a native entity state, subscribe to events, and call services over the LAN. The computer running PixelMug Studio needs access to Home Assistant.

## Run in Studio

1. Copy `bot/config.example.js` to `bot/config.js`. Set `baseUrl` to the local Home Assistant URL, `token` to a long-lived access token from your Home Assistant profile, and `entityId` to an entity such as `switch.your_plug`. Keep `bot/config.js` local. It is excluded from Git and Studio deployment.
2. With Node.js 22 or later, run `npm ci` in this directory.
3. Open this directory in Studio and start a configured Bot with `bot/index.js` as its entry point. Studio supplies `BOT_TOKEN` and `BOT_API_BASE_URL`.
4. Open a private Bubble chat with the Bot and send the commands below. Use a test Bot and a test entity. Anyone who can start a private chat with this Bot can read and control the configured entity.

| Command | What it demonstrates |
|---|---|
| `/state` | Read the configured entity's current `state` using `getStates()`. |
| `/inspect` | Show the native state object, including `attributes`. |
| `/watch` | Subscribe to `state_changed` for the configured entity and to the custom `pixelmug_demo_event`. The chat keeps receiving updates until `/unwatch` or until the Bot stops. |
| `/unwatch` | Stop updates in this chat. The Bot unsubscribes from Home Assistant when the last chat stops watching. |
| `/on`, `/off` | Check whether the entity's domain offers `turn_on` or `turn_off` via `getServices()` and call that service with the configured entity as the target. |

## Verify the three paths

1. Send `/state` and `/inspect`. Compare the reply with the entity in Home Assistant under **Developer tools → States**.
2. Send `/watch` and change the entity in Home Assistant. The Bot should report the old and new states. In **Developer tools → Events**, fire `pixelmug_demo_event` with test data such as `{"message":"hello"}`. The Bot should echo the event data. Use a long-lived token from a Home Assistant administrator to subscribe to the custom event.
3. Send `/on` and `/off` for a test switch. Verify that Home Assistant changes its state, then send `/state` to read it back. Send `/unwatch` and change the switch again to verify that this chat stops receiving updates.

The [Bot entry point](bot/index.js) contains the connection and command code. It uses HASS entity IDs and domain service names directly.
