# Android release signing (issue #171)

The sideload APK attached to GitHub Releases is signed with a stable key so
installed apps can upgrade in place. Everything secret lives in GitHub, never
in tracked source:

| Name | Kind | Purpose |
|------|------|---------|
| `VSK_ANDROID_RELEASE_KEYSTORE` | secret | Base64 of the `.jks` keystore (cert + key) |
| `VSK_ANDROID_KEY_STORE_PASSWORD` | secret | Keystore store password |
| `VSK_ANDROID_KEY_PASSWORD` | secret | Key password (alias `valkyriessh`) |
| `VSK_ANDROID_RELEASE_CERT_SHA256` | variable | Certificate SHA-256 digest; the APK step fails on mismatch once set |

The signing job (`android-apk` in `.github/workflows/android.yml`) is skipped
for `pull_request` events, so untrusted PR code never sees keystore material.
Passwords are injected into the Gradle scaffold at write time and are never
echoed into logs; a marker-count check verifies the wiring instead of printing
the block.

## Backup discipline

A copy of the `.jks` lives on the maintainer box (`~/vsk-release.jks`). Losing
it breaks upgrade installs for existing users (a new certificate cannot replace
an installed signing key silently). Keep an offline backup; treat it like any
long-lived credential — encrypted at rest, not shared in chat or issues.

## Rotating the passwords WITHOUT breaking upgrades

The certificate/signing key must stay identical, so only the *passwords* may
rotate (never regenerate the keystore itself):

```sh
# On a machine with the keystore copy:
keytool -storepasswd -keystore vsk-release.jks          # old → new store password
keytool -keypasswd  -keystore vsk-release.jks -alias valkyriessh  # old → new key password

# Refresh the keystore secret:
base64 -w0 vsk-release.jks | gh secret set VSK_ANDROID_RELEASE_KEYSTORE --repo mwbreur/ValkyrieSSH
gh secret set VSK_ANDROID_KEY_STORE_PASSWORD --repo mwbreur/ValkyrieSSH   # prompts, nothing in shell history
gh secret set VSK_ANDROID_KEY_PASSWORD      --repo mwbreur/ValkyrieSSH

# Record the certificate digest so the CI check enforces it:
APKSIGNER=$(ls "$ANDROID_HOME"/build-tools/*/apksigner | tail -1)
"$APKSIGNER" verify --print-certs any-release.apk | grep -i 'SHA-256 digest'
gh variable set VSK_ANDROID_RELEASE_CERT_SHA256 --repo mwbreur/ValkyrieSSH   # paste the digest
```

After rotation, sign one local APK with the new passwords and confirm it
installs as an upgrade over the currently installed build before tagging a
release. These are sideload-grade credentials — not Play Store grade (no
Play App Signing, no attestation); see `docs/design/mobile-companion.md` §3.2
for what device-side proof still requires.

## Truly rotating the key (breaks upgrades)

Replacing the certificate forces every user to uninstall and reinstall once.
Do this only deliberately (e.g. suspected key compromise), announce it in the
release notes, and update all four values above plus the backup.