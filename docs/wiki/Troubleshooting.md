# Troubleshooting

## Host connection fails

1. Confirm the hostname, port and username.
2. Test network reachability and SSH service availability outside ValkyrieSSH.
3. Check whether the host requires a VPN, bastion/ProxyJump or a specific identity file.
4. If host-key verification fails, verify the fingerprint out-of-band. A changed key must not be bypassed without confirmation.
5. Use the application's Test connection diagnostics for user-triggered DNS, TCP, SSH handshake, host-key and authentication checks.

## Authentication problems

- Confirm the correct private key is selected and readable.
- If the key is encrypted, enter its passphrase when prompted.
- Confirm the matching public key is present in the server account's `authorized_keys`.
- Check server-side SSH authentication policy and account permissions.
- Keyboard-interactive prompts may require an additional response.

## SFTP and file transfer

Check remote filesystem permissions, available disk space and whether the remote account can traverse parent directories. For recursive sync, inspect the preview before applying; target-only files are not deleted by default and overwrites require explicit confirmation.

## Android app cannot connect (works with Tailscale enabled)

The app ships with full internet permissions and dials hosts through the system DNS resolver, so an every-host failure that disappears the moment Tailscale is enabled is an OS-level or routing condition, not an app defect. Two common causes:

1. **Per-app network restriction.** Android can restrict individual apps (data saver, "unrestricted data" off, OEM battery managers, device policy) — a common hit on sideloaded apps. Tailscale runs as a VPN service, so its traffic is attributed to the unrestricted VPN app and everything appears to work at once.
2. **Reachability.** Hosts defined by LAN-only addresses (`192.168.x.x`) or tailnet MagicDNS names (`.ts.net`) do not resolve or route outside the tailnet/LAN; Tailscale supplies both name resolution and the route immediately.

Discriminate: try an IP literal instead of a hostname, check Settings → Apps → ValkyrieSSH → mobile data is unrestricted, and test the same host on home Wi-Fi with Tailscale off. If hosts must work without a VPN, publish them (port forward or reverse proxy) or keep Tailscale always-on.

## Android background sync

Periodic cloud sync is scheduled by the OS (WorkManager, network-gated, 15-minute floor) and survives the app being closed, the process being killed or the phone rebooting. The opt-in **Keep the session key** toggle (Settings › Cloud sync) lets rounds run with the GUI closed; turning it off deletes the sealed key. If rounds still do not run: exempt ValkyrieSSH from battery optimization, and remember imports stay manual (preview → confirm). Physical-device proof of these paths remains user-side after the tracking issues were closed.

## macOS local network permission

If LAN hosts fail with a route/network permission error, check System Settings → Privacy & Security → Local Network and allow ValkyrieSSH. The terminal application running the TUI may need its own permission.

## Synology SSH shell access

Synology DSM may restrict shell access to members of the administrators group and requires SSH service to be enabled. SFTP access may still work for accounts that do not have an interactive shell.

## Linux Wayland

If window decorations or controls behave incorrectly, check the Linux Wayland troubleshooting note: [linux-wayland.md](../../doc/linux-wayland.md). Compare with the current release before applying environment-variable workarounds.

## More help

Check the [main README](../../README.md), [open issues](https://github.com/mwbreur/ValkyrieSSH/issues) and [releases](https://github.com/mwbreur/ValkyrieSSH/releases).
