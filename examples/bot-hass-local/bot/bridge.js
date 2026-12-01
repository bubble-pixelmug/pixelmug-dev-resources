import { HassBridge } from "@jeejio-bubble/bot/devices/hass";

export async function connectHass() {
  const configUrl = new URL("./config.js", import.meta.url);
  let config;
  try {
    config = (await import(configUrl.href)).default;
  } catch (error) {
    if (error.code !== "ERR_MODULE_NOT_FOUND" || error.url !== configUrl.href) throw error;
    throw new Error("Copy bot/config.example.js to bot/config.js and fill in your Home Assistant settings.");
  }
  if (!config?.baseUrl || !config.token || config.token === "YOUR_HASS_LONG_LIVED_ACCESS_TOKEN" || !config.entityId) {
    throw new Error("Configure baseUrl, token and entityId in bot/config.js.");
  }
  const bridge = new HassBridge({ baseUrl: config.baseUrl, token: config.token });
  await bridge.start();
  return { bridge, config };
}
