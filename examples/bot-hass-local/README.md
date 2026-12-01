# Home Assistant LAN Bridge

Use a private Bubble chat to inspect a Home Assistant entity, watch for events, and call entity actions through the Bridge. The computer running Studio must be able to reach Home Assistant over the local network.

## Run in Studio

1. Copy `bot/config.example.js` to `bot/config.js`. Fill in the local Home Assistant URL, a long-lived access token, and the `entityId` you want to test. Git ignores the local config file. A `switch.*` or `light.*` entity is a good starting point.
2. With Node.js 22 or later, run `npm ci` in this directory.
3. Open this directory in Studio, select `bot/index.js` as the entry point, choose a configured Bot, and start it. Studio injects `BOT_TOKEN` and `BOT_API_BASE_URL`.
4. Send the commands below in a private Bubble chat with the Bot.

Anyone who can start a private chat with this example Bot can query and control the configured entity. If a command is sent in a group chat, the Bot asks the sender to use a private chat.

| Command | What it demonstrates |
|---|---|
| `/inspect` | Compare the raw Home Assistant state with the Bridge's `capabilities` and `availableActions`, and see the device name, area, floor, and labels. |
| `/state` | Read the configured entity's current state from the Bridge cache. |
| `/watch` | Watch for `ha.state_changed` events for the configured entity and for the Home Assistant custom event `pixelmug_demo_event`. The Bot forwards updates to the private chat. |
| `/unwatch` | Stop both watches for this chat. |
| `/on`, `/off` | Check `availableActions` for the configured `entityId`. The Bot calls `turnOn` or `turnOff` if available and reports unavailable actions in the chat. |

## Test events

After sending `/watch`, change the configured entity's state in Home Assistant. The Bot reports the old and new states. You can also fire `pixelmug_demo_event` in **Developer tools → Events** with test data such as `{"message":"hello"}`. The Bot forwards the event data. Subscribing to custom events requires Home Assistant administrator permissions. Each private chat can start or stop its watch independently.

[`bot/bridge.js`](bot/bridge.js) loads the local configuration and connects to Home Assistant. [`bot/index.js`](bot/index.js) handles commands, subscriptions, and chat replies.
