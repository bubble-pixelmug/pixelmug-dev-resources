import { BubbleBot } from '@jeejio-bubble/bot/sdk';
import PixelMugS1 from '@jeejio-bubble/bot/devices/pixelmug-s1';

const bot = new BubbleBot(requiredEnv('BOT_TOKEN'), {
  apiBaseUrl: process.env.BOT_API_BASE_URL,
});
const mug = new PixelMugS1();
bot.registerDevices([mug]);

const mpsId = requiredEnv('STUDIO_MPS_ID');
const mpsVersion = requiredEnv('STUDIO_MPS_VERSION');
const pendingInstalls = new Map();

bot.on('device_notify', async (ctx) => {
  const deviceId = String(ctx.from?.id || '');
  for (const event of mug.parseNotify(ctx.tal?.notify || [])) {
    const value = event.params?.value;
    if (event.name === 'mpyVmError') {
      await finishInstall(deviceId, `Device program error: ${value}`);
    } else if (event.name === 'mpyVmEvent') {
      if (value === 'MPS_IS_RUNNING') await finishInstall(deviceId, 'MPY is running and the counter is active.');
      if (value === 'INSTALL_FAIL') await finishInstall(deviceId, 'MPY installation failed. Check the Studio device log.');
      if (value === 'RUNNING_FAIL') await finishInstall(deviceId, 'MPY failed to start. Check the Studio device log.');
    }
  }
});

bot.on('message:text', async (ctx) => {
  const command = extractCommand(ctx.message?.content || ctx.message?.text || '');

  if (command === '/help') {
    await ctx.sendText('This example keeps a 0-999 counter in a local MPY file.\n\nUse /bindPixelMug, /installMPY, /enableAutoStart, or /disableAutoStart. Reboot the device after enabling auto start to see the counter resume from its saved value.');
    return;
  }

  if (command === '/bindPixelMug') {
    await ctx.sendBindDevice({
      content: 'Select the PixelMug S1 for this example.',
      actionButtonTitle: 'Bind PixelMug',
    });
    return;
  }

  if (command === '/enableAutoStart' || command === '/disableAutoStart') {
    const device = await boundDevice(ctx);
    if (!device) return;
    const enable = command === '/enableAutoStart';
    try {
      const rpc = mug.rpc.talEnableMPSAutoStart({ id: mpsId, version: mpsVersion, enable });
      const response = await bot.callDevice(ctx.chat, device, rpc);
      const result = response?.tal?.result ?? response?.result ?? response;
      const value = result?.value ?? result?.return ?? result;
      await ctx.sendText(value === true || value === 1 || value === 'true' || value === '1'
        ? `MPY auto start ${enable ? 'enabled' : 'disabled'}.`
        : `The device did not confirm that MPY auto start was ${enable ? 'enabled' : 'disabled'}.`);
    } catch (error) {
      await ctx.sendText(`Auto start request failed: ${error.message || error}`);
    }
    return;
  }

  if (command !== '/installMPY') return;
  const device = await boundDevice(ctx);
  if (!device) return;
  const deviceId = String(device.deviceId);
  if (pendingInstalls.has(deviceId)) {
    await ctx.sendText('MPY is already installing or starting. Please wait.');
    return;
  }

  const pending = { ctx };
  pendingInstalls.set(deviceId, pending);
  pending.timer = setTimeout(() => finishInstall(deviceId, 'The device did not report a result in time. Check Studio and try again.').catch(console.error), 120000);
  pending.timer.unref?.();

  try {
    await ctx.sendText('Installing and starting the counter MPY. Please wait.');
    const response = await bot.callDevice(ctx.chat, device, mug.rpc.talMpyExecOneScript({ id: mpsId, version: mpsVersion }));
    if (pendingInstalls.get(deviceId) !== pending) return;
    const result = response?.tal?.result ?? response?.result ?? response;
    const code = Number(result?.value ?? result?.return ?? result);
    if (code === 264) await finishInstall(deviceId, 'MPY is already running and the counter is active.');
    else if ([260, 261, 262, 263, 265].includes(code)) await ctx.sendText('Install request accepted. Waiting for the device.');
    else await finishInstall(deviceId, `The device rejected the install request (code ${code}).`);
  } catch (error) {
    if (pendingInstalls.get(deviceId) === pending) await finishInstall(deviceId, `Installation failed: ${error.message || error}`);
  }
});

bot.on('error', (ctx) => console.error(ctx.error?.message || ctx.error));
await bot.setCommands([
  { command: 'help', description: 'Show help information' },
  { command: 'bindPixelMug', description: 'Bind a PixelMug S1' },
  { command: 'installMPY', description: 'Install and run the counter' },
  { command: 'enableAutoStart', description: 'Enable MPY auto start' },
  { command: 'disableAutoStart', description: 'Disable MPY auto start' },
]);
await bot.start();

async function boundDevice(ctx) {
  const [device] = await bot.getBoundDevices(ctx);
  if (device) return device;
  await ctx.sendBindDevice({ content: 'Bind a PixelMug S1 first.', actionButtonTitle: 'Bind PixelMug' });
  return null;
}

async function finishInstall(deviceId, message) {
  const pending = pendingInstalls.get(deviceId);
  if (!pending) return;
  pendingInstalls.delete(deviceId);
  clearTimeout(pending.timer);
  await pending.ctx.sendText(message);
}

function extractCommand(value) {
  const match = String(value || '').trim().match(/\/[a-zA-Z0-9_-]+(?:@[a-zA-Z0-9_-]+)?/);
  return match ? match[0].split('@')[0] : '';
}

function requiredEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}
