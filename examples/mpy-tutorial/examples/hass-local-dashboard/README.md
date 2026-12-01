# Home Assistant LAN dashboard

The PixelMug reads three Home Assistant entities over a direct WebSocket connection. The existing `mpy-tutorial` Bot handles device binding and MPY installation.

1. Copy the files from this example into the tutorial project's `mpy/` folder, including `mps.json` and `assets/canvas256x256.png`. See the [tutorial installation instructions](../../README.md).
2. Edit the copy of `hass_config.py` in `mpy/`. Fill in `HASS_URL`, `HASS_TOKEN` (a Home Assistant long-lived access token), and the IDs of a switch, a lock, and a temperature sensor with `device_class: temperature` and `state_class: measurement`. Use the HASS LAN IP, for example `http://192.168.1.100`. If your HASS is served on a non-default port, include it, for example `http://192.168.1.100:8123`. The app adds `/api/websocket` if needed. A `.local` name that works on your computer may fail to resolve on the mug.
3. Keep the mug and HASS on a reachable local network. Open the `mpy-tutorial` project in Studio, bind the mug, and run the MPY program. Keep the configured source and installed package private because they contain the HASS token. An `http://` or `ws://` connection sends the token without TLS.

The mug rotates through the three states every three seconds. The temperature page uses the sensor's reported unit and shows one decimal. On a live lock transition to `locked` or `unlocked`, the mug shows the centered word for ten seconds and then returns to the rotation. The initial state and reconnect snapshots populate the icons silently. Unavailable entities display a placeholder.

While the switch icon is displayed, a single tap sends `switch.turn_on` if HASS reports the switch as off, or `switch.turn_off` if HASS reports it as on. The icon updates when HASS reports the new state. The HASS account used by the token must have permission to control the switch.

The example subscribes only to the three configured IDs with `subscribe_entities`, merges compact state and attribute changes, and automatically resubscribes after a connection loss. Turn the switch on and off, lock and unlock the lock, and compare the temperature and unit with HASS to verify the display.
