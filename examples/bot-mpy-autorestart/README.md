# Bot MPY Auto Restart

This example demonstrates how a Bot can install an MPY application and enable or disable its automatic startup after a PixelMug reboot.

The MPY program displays a counter from `0` to `999` in the center of the screen. It saves the current value to `counter.txt` on the device. When the device restarts, the program reads that file and continues from the saved value.

Open this directory in PixelMug Studio, configure the Bot token, and bind a PixelMug S1. Use the commands in this order:

1. `/bindPixelMug` binds a device.
2. `/installMPY` installs and starts the counter.
3. `/enableAutoStart` enables automatic MPY startup after reboot.
4. Restart the PixelMug and watch the counter continue from its saved value.
5. `/disableAutoStart` disables automatic startup for this MPS.

The Bot uses the Studio injected `STUDIO_MPS_ID` and `STUDIO_MPS_VERSION` values for both `talMpyExecOneScript` and `talEnableMPSAutoStart`. The auto-start setting applies to that MPS ID and version.

The `version` field in the auto-start RPC may be an empty string. An empty version matches all versions of the specified MPS ID, so the device will automatically restart any version of that MPS after reboot.
