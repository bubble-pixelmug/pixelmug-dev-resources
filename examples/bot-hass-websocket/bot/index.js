import { BubbleBot } from "@jeejio-bubble/bot/sdk";
import {
  callService,
  createConnection,
  createLongLivedTokenAuth,
  getServices,
  getStates,
} from "home-assistant-js-websocket";

const commands = [
  { command: "state", description: "Read the configured entity's state" },
  { command: "inspect", description: "Show the native Home Assistant state object" },
  { command: "watch", description: "Watch state changes and the demo event" },
  { command: "unwatch", description: "Stop watching Home Assistant events" },
  { command: "on", description: "Call turn_on for the configured entity" },
  { command: "off", description: "Call turn_off for the configured entity" },
];
const eventType = "pixelmug_demo_event";
const botToken = process.env.BOT_TOKEN?.trim();
const apiBaseUrl = process.env.BOT_API_BASE_URL?.trim();
if (!botToken || !apiBaseUrl) throw new Error("Start this project in Studio to inject the Bubble bot credentials.");

const { baseUrl, token, entityId } = await loadConfig();
const domain = entityId.split(".")[0];
const bot = new BubbleBot(botToken, { apiBaseUrl });
const auth = createLongLivedTokenAuth(baseUrl, token);
const connection = await createConnection({ auth }).catch(error => {
  throw new Error("Could not connect to Home Assistant. Check the URL and token in bot/config.js.", { cause: error });
});

const watchers = new Map();
let unsubscribe = [];
let watchCommands = Promise.resolve();

bot.on("message:text", async ctx => {
  const command = ctx.message.text?.trim().split(/\s+/, 1)[0].toLowerCase();
  if (!commands.some(entry => `/${entry.command}` === command)) return;
  if (ctx.chat?.type !== "private") return ctx.sendText("Please use Home Assistant commands in a private chat with this Bot.");

  try {
    if (command === "/watch" || command === "/unwatch") {
      // Serialize subscription changes when multiple chats send commands together.
      const update = watchCommands.then(() => configureWatch(ctx, command === "/watch"));
      watchCommands = update.catch(() => {});
      return await update;
    }

    if (!connection.connected) return ctx.sendText("Home Assistant is disconnected.");
    const entity = (await getStates(connection)).find(state => state.entity_id === entityId);
    if (!entity) return ctx.sendText(`Home Assistant did not return ${entityId}.`);
    if (command === "/state") return ctx.sendText(`${entityId}: ${entity.state}`);
    if (command === "/inspect") return ctx.sendText(JSON.stringify(entity, null, 2));

    const service = command === "/on" ? "turn_on" : "turn_off";
    const services = await getServices(connection);
    if (!services[domain]?.[service]) return ctx.sendText(`Home Assistant does not offer ${domain}.${service}.`);
    await callService(connection, domain, service, {}, { entity_id: entityId });
    await ctx.sendText(`Home Assistant accepted ${domain}.${service} for ${entityId}.`);
  } catch (error) {
    console.error("[hass-websocket] Command failed:", error);
    await ctx.sendText("The Home Assistant command failed. Check the Bot logs and token permissions.");
  }
});

try {
  await bot.setCommands(commands);
  await bot.start({ device: false });
} catch (error) {
  connection.close();
  throw error;
}

async function loadConfig() {
  const configUrl = new URL("./config.js", import.meta.url);
  let config;
  try {
    config = (await import(configUrl.href)).default;
  } catch (error) {
    if (error.code !== "ERR_MODULE_NOT_FOUND" || error.url !== configUrl.href) throw error;
    throw new Error("Copy bot/config.example.js to bot/config.js and fill in your Home Assistant settings.");
  }
  const baseUrl = config?.baseUrl?.trim();
  const token = config?.token?.trim();
  const entityId = config?.entityId?.trim();
  if (!/^https?:\/\//i.test(baseUrl || "") || !token || token === "YOUR_HASS_LONG_LIVED_ACCESS_TOKEN" || !/^\w+\.\w+$/.test(entityId || "")) {
    throw new Error("Configure an HTTP(S) baseUrl, a long-lived token and a domain.object_id in bot/config.js.");
  }
  return { baseUrl, token, entityId };
}

async function configureWatch(ctx, enabled) {
  const chatId = ctx.chat.id;
  if (!enabled) {
    watchers.delete(chatId);
    if (!watchers.size) await stopWatching();
    return ctx.sendText("Home Assistant watch stopped.");
  }

  if (watchers.has(chatId)) return ctx.sendText("Home Assistant watch is already running in this chat.");
  if (!connection.connected) return ctx.sendText("Home Assistant is disconnected.");
  if (!watchers.size) {
    const stopState = await connection.subscribeEvents(({ data }) => {
      if (data.entity_id !== entityId || data.old_state?.state === data.new_state?.state) return;
      notifyWatchers(`State ${entityId}: ${data.old_state?.state ?? "(none)"} -> ${data.new_state?.state ?? "(removed)"}`);
    }, "state_changed");
    try {
      const stopEvent = await connection.subscribeEvents(({ data }) => {
        notifyWatchers(`Event ${eventType}: ${JSON.stringify(data)}`);
      }, eventType);
      unsubscribe = [stopState, stopEvent];
    } catch (error) {
      await stopState();
      throw error;
    }
  }

  watchers.set(chatId, ctx);
  return ctx.sendText(`Watching ${entityId} and ${eventType}. Send /unwatch to stop.`);
}

async function stopWatching() {
  const subscriptions = unsubscribe;
  unsubscribe = [];
  await Promise.all(subscriptions.map(stop => stop()));
}

function notifyWatchers(text) {
  for (const ctx of watchers.values()) {
    void ctx.sendText(text).catch(error => console.error("[hass-websocket] Watch message failed:", error));
  }
}
