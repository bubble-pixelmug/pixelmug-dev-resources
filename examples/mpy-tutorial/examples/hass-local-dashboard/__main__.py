"""Display three HASS entities over one direct LAN WebSocket subscription."""

import asyncio
import math
import time

import micropyxel as pyxel
import mpy_button
from mps_websocket import ws_connect

from hass_config import (
    HASS_URL, HASS_TOKEN, SWITCH_ENTITY_ID, LOCK_ENTITY_ID, TEMPERATURE_ENTITY_ID,
)

ENTITY_IDS = (SWITCH_ENTITY_ID, LOCK_ENTITY_ID, TEMPERATURE_ENTITY_ID)
TEMPERATURE_ATTRIBUTES = ("device_class", "state_class", "unit_of_measurement")
LOCK_STATES = ("locked", "unlocked")
ICONS = {
    "locked": (0, 0, 10, 8),
    "unlocked": (0, 8, 10, 8),
    "on": (12, 0, 7, 13),
    "off": (20, 0, 7, 13),
    "temperature": (29, 0, 7, 13),
}
PAGE_MS = 5000
LOCK_ALERT_MS = 10000


class Dashboard:
    def __init__(self):
        self.states = {}
        self.temperature_attrs = {}
        self.status = "CONNECT"
        self.alert = None
        self.alert_until = 0
        self.connection = None
        self.request_id = 1  # ID 1 is reserved for the entity subscription.

    def next_request_id(self):
        self.request_id += 1
        return self.request_id

    def reset_connection(self):
        self.states.clear()
        self.temperature_attrs.clear()

    def apply_event(self, event, now):
        # HASS sends a full initial snapshot in "a"; changes use "c"/"+"/"-".
        for entity_id, state in event.get("a", {}).items():
            if entity_id in ENTITY_IDS:
                self.states[entity_id] = state.get("s")
            if entity_id == TEMPERATURE_ENTITY_ID:
                attrs = state.get("a", {})
                self.temperature_attrs = {key: attrs.get(key) for key in TEMPERATURE_ATTRIBUTES}
        for entity_id, diff in event.get("c", {}).items():
            if entity_id not in ENTITY_IDS:
                continue
            added = diff.get("+", {})
            if "s" in added:
                old = self.states.get(entity_id)
                state = added["s"]
                self.states[entity_id] = state
                if (entity_id == LOCK_ENTITY_ID and state in LOCK_STATES
                        and old not in (None, "unknown", "unavailable") and old != state):
                    self.alert = state.upper()
                    self.alert_until = time.ticks_add(now, LOCK_ALERT_MS)
            if entity_id == TEMPERATURE_ENTITY_ID:
                attrs = added.get("a", {})
                for key in TEMPERATURE_ATTRIBUTES:
                    if key in attrs:
                        self.temperature_attrs[key] = attrs[key]
                for key in diff.get("-", {}).get("a", ()):
                    self.temperature_attrs.pop(key, None)
        for entity_id in event.get("r", ()):
            self.states.pop(entity_id, None)
            if entity_id == TEMPERATURE_ENTITY_ID:
                self.temperature_attrs.clear()

    def temperature(self):
        attrs = self.temperature_attrs
        if attrs.get("device_class") != "temperature" or attrs.get("state_class") != "measurement":
            return "--", ""
        unit = attrs.get("unit_of_measurement")
        if unit not in ("°C", "°F", "C", "F"):
            return "--", ""
        try:
            value = float(self.states.get(TEMPERATURE_ENTITY_ID))
        except (ValueError, TypeError):
            return "--", ""
        if not math.isfinite(value):
            return "--", ""
        text = "%.1f" % value
        return (text, unit[-1]) if len(text) <= 6 else ("--", "")

    def frame(self, page, now):
        if self.alert is not None:
            if time.ticks_diff(self.alert_until, now) > 0:
                return ("text", self.alert)
            self.alert = None
        if self.status:
            return ("text", self.status)
        state = self.states.get(ENTITY_IDS[page])
        if page == 0:
            return ("icon", state) if state in ("on", "off") else ("text", "SW N/A")
        if page == 1:
            return ("icon", state) if state in LOCK_STATES else ("text", "LOCK N/A")
        number, unit = self.temperature()
        return ("temperature", number, unit)


def draw_icon(name, x=None):
    sx, sy, width, height = ICONS[name]
    pyxel.blt((32 - width) // 2 if x is None else x, (16 - height) // 2,
              0, sx, sy, width, height, 0)


def draw(frame):
    pyxel.cls(0)
    if frame[0] == "icon":
        draw_icon(frame[1])
    elif frame[0] == "temperature":
        draw_icon("temperature", 0)
        number, unit = frame[1:]
        text = number + unit
        if len(text) <= 6:
            pyxel.text(7 + (25 - len(text) * 4) // 2, 5, text, 7)
        else:
            pyxel.text(7 + (25 - len(number) * 4) // 2, 2, number, 7)
            pyxel.text(17, 9, unit, 7)
    else:
        text = frame[1]
        pyxel.text((32 - len(text) * 4) // 2, 5, text, 7)
    pyxel.render_graphics()


async def display(dashboard):
    last_frame = None
    page = 0
    deadline = time.ticks_add(time.ticks_ms(), PAGE_MS)
    while True:
        now = time.ticks_ms()
        if time.ticks_diff(now, deadline) >= 0:
            page = (page + 1) % len(ENTITY_IDS)
            deadline = time.ticks_add(now, PAGE_MS)
        frame = dashboard.frame(page, now)
        if frame != last_frame:
            draw(frame)
            last_frame = frame
        if mpy_button.get() == "click" and page == 0 and frame[0] == "icon":
            await toggle_switch(dashboard, frame[1])
        await asyncio.sleep_ms(50)


async def toggle_switch(dashboard, state):
    ws = dashboard.connection
    if ws is None:
        return
    try:
        await ws.send_json({
            "id": dashboard.next_request_id(),
            "type": "call_service",
            "domain": "switch",
            "service": "turn_off" if state == "on" else "turn_on",
            "target": {"entity_id": SWITCH_ENTITY_ID},
        })
    except (OSError, EOFError, asyncio.TimeoutError) as error:
        print("[hass] Switch request failed:", error)


async def heartbeat(ws, dashboard):
    while True:
        await asyncio.sleep(20)
        try:
            await ws.send_json({"id": dashboard.next_request_id(), "type": "ping"})
        except (OSError, EOFError, asyncio.TimeoutError):
            # The receiver reconnects on its own timeout or socket error.
            return


def websocket_url(base_url):
    url = base_url.rstrip("/")
    if url.startswith("https://"):
        url = "wss://" + url[8:]
    elif url.startswith("http://"):
        url = "ws://" + url[7:]
    return url if url.endswith("/api/websocket") else url + "/api/websocket"


async def watch_hass(dashboard, url):
    delay = 1
    while True:
        dashboard.status = "CONNECT"
        dashboard.reset_connection()
        try:
            async with ws_connect(url, receive_timeout=45) as ws:
                if (await ws.receive_json()).get("type") != "auth_required":
                    raise ValueError("Unexpected Home Assistant handshake")
                await ws.send_json({"type": "auth", "access_token": HASS_TOKEN})
                auth = await ws.receive_json()
                if auth.get("type") == "auth_invalid":
                    dashboard.status = "AUTH ERR"
                    print("[hass] Authentication failed. Check HASS_TOKEN.")
                    return
                if auth.get("type") != "auth_ok":
                    raise ValueError("Unexpected Home Assistant auth response")

                await ws.send_json({"id": 1, "type": "subscribe_entities", "entity_ids": ENTITY_IDS})
                result = await ws.receive_json()
                if result.get("id") != 1 or not result.get("success"):
                    dashboard.status = "SUB ERR"
                    print("[hass] Entity subscription rejected:", result.get("error", {}))
                    return

                dashboard.connection = ws
                ping = asyncio.create_task(heartbeat(ws, dashboard))
                try:
                    while True:
                        message = await ws.receive_json()
                        if message.get("type") == "event" and message.get("id") == 1:
                            dashboard.apply_event(message["event"], time.ticks_ms())
                            dashboard.status = None
                            delay = 1
                        elif message.get("type") == "result" and message.get("success") is False:
                            print("[hass] Switch action rejected:", message.get("error", {}))
                finally:
                    dashboard.connection = None
                    ping.cancel()
                    try:
                        await ping
                    except asyncio.CancelledError:
                        pass
        except (OSError, EOFError, ValueError, asyncio.TimeoutError) as error:
            print("[hass] Connection lost:", error)
        dashboard.status = "OFFLINE"
        await asyncio.sleep(delay)
        delay = min(delay * 2, 30)


async def main():
    pyxel.init(start_audio=False)
    try:
        pyxel.images(0).load_from_png(0, 0, "assets/canvas256x256.png", True)
        url = websocket_url(HASS_URL)
        if not HASS_TOKEN or not url.startswith(("ws://", "wss://")):
            print("[hass] Set HASS_URL and HASS_TOKEN in hass_config.py.")
            draw(("text", "SETUP"))
            while True:
                await asyncio.sleep(1)
        dashboard = Dashboard()
        mpy_button.clear()
        screen = asyncio.create_task(display(dashboard))
        try:
            await watch_hass(dashboard, url)
            while True:
                await asyncio.sleep(1)
        finally:
            screen.cancel()
            try:
                await screen
            except asyncio.CancelledError:
                pass
    finally:
        pyxel.cls(0)
        pyxel.render_graphics()
        pyxel.destroy()


if __name__ == "__main__":
    asyncio.run(main())
