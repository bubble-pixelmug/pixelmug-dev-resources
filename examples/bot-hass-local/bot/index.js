import { BubbleBot } from "@jeejio-bubble/bot/sdk";
import { connectHass } from "./bridge.js";

const token = process.env.BOT_TOKEN?.trim();
const apiBaseUrl = process.env.BOT_API_BASE_URL?.trim();
if (!token || !apiBaseUrl) throw new Error("Start this project in Studio to inject the Bubble bot credentials.");

const { bridge, config } = await connectHass();
const bot = new BubbleBot(token, { apiBaseUrl });
const actions = { "/on": "turnOn", "/off": "turnOff" };
const eventType = "pixelmug_demo_event";
const watchers = new Map();
let stopWatching;
let watchCommands = Promise.resolve();

bot.on("message:text", async ctx => {
  const command = String(ctx.message?.content || ctx.message?.text || "").trim().split(/\s+/, 1)[0].toLowerCase();
  const action = Object.hasOwn(actions, command) ? actions[command] : undefined;
  const isWatchCommand = command === "/watch" || command === "/unwatch";
  if (!isWatchCommand && !["/state", "/inspect"].includes(command) && !action) return;

  if (ctx.chat?.type !== "private") return ctx.sendText("Please use Home Assistant commands in a private chat with this Bot.");

  if (isWatchCommand) {
    const chatId = String(ctx.chat.id ?? "");
    if (!chatId) return ctx.sendText("Could not identify this chat for a Home Assistant watch.");
    const result = watchCommands.then(() => configureWatch(ctx, chatId, command === "/watch"));
    watchCommands = result.catch(error => {
      console.error("[hass-local] Watch failed:", error.message);
    });
    try { await result; }
    catch { await ctx.sendText("Could not change the watch. Check the Bot logs and Home Assistant token permissions."); }
    return;
  }
  if (!bridge.started || !bridge.client.connected) return ctx.sendText("Home Assistant is disconnected.");
  const entity = bridge.entities.get(config.entityId);
  if (!entity) return ctx.sendText("The configured entity was not found.");
  if (command === "/state") {
    return ctx.sendText(`${entity.name}: ${entity.state ?? "unknown"}`);
  }
  if (command === "/inspect") return ctx.sendText(inspectEntity(entity));
  if (!entity.availableActions.includes(action)) return ctx.sendText(`${entity.name} does not currently offer ${action}.`);
  try {
    await bridge.entities.call(entity, action);
    await ctx.sendText(`Home Assistant accepted ${command} for ${entity.name}.`);
  } catch (error) {
    console.error("[hass-local] Action failed:", error.message);
    await ctx.sendText("Home Assistant could not execute the action.");
  }
});

function inspectEntity(entity) {
  const context = bridge.model.contextForEntity(entity.entityId);
  return JSON.stringify({
    hassState: bridge.getState(entity.entityId),
    capabilities: entity.capabilities,
    availableActions: entity.availableActions,
    device: context.device?.name_by_user || context.device?.name,
    area: context.area?.name,
    floor: context.floor?.name,
    labels: context.labels.map(label => label.name),
  }, null, 2);
}

function notifyWatchers(text) {
  for (const ctx of watchers.values()) {
    void ctx.sendText(text).catch(error => {
      console.error("[hass-local] Watch message failed:", error.message);
    });
  }
}

function onCustomEvent({ event }) {
  notifyWatchers(`Event ${eventType}: ${JSON.stringify(event.data || {})}`);
}

async function configureWatch(ctx, chatId, enabled) {
  if (!enabled) {
    watchers.delete(chatId);
    if (!watchers.size && stopWatching) {
      const stop = stopWatching;
      stopWatching = undefined;
      await stop();
    }
    return ctx.sendText("Home Assistant watch stopped.");
  }
  if (watchers.has(chatId)) return ctx.sendText("Home Assistant watch is already running in this chat.");
  if (!bridge.started || !bridge.client.connected) return ctx.sendText("Home Assistant is disconnected.");
  if (!stopWatching) {
    const unsubscribeEvent = await bridge.subscribeEvent(eventType, onCustomEvent);
    const unsubscribeState = bridge.on("ha.state_changed", ({ entityId, oldState, newState }) => {
      if (entityId !== config.entityId) return;
      notifyWatchers(`State ${entityId}: ${oldState?.state ?? "(none)"} → ${newState?.state ?? "(removed)"}`);
    });
    stopWatching = async () => {
      unsubscribeState();
      await unsubscribeEvent();
    };
  }
  watchers.set(chatId, ctx);
  return ctx.sendText(`Watching ${config.entityId} and ${eventType}. Send /unwatch to stop.`);
}

try {
  await bot.setCommands([
    { command: "inspect", description: "Inspect the entity, capabilities and registry context" },
    { command: "state", description: "Read the configured entity" },
    { command: "watch", description: "Watch entity changes and the demo event" },
    { command: "unwatch", description: "Stop watching Home Assistant events" },
    { command: "on", description: "Turn on the configured entity if supported" },
    { command: "off", description: "Turn off the configured entity if supported" },
  ]);
  await bot.start({ device: false });
} catch (error) {
  await bridge.stop();
  throw error;
}
