# Installing Atlas

## Windows

1. Download `Atlas_<version>_x64-setup.exe` from the
   [latest release](https://github.com/dgerm17/atlas/releases/latest).
2. Run it.

The installer is per-user, so Windows does not prompt for administrator
rights. Atlas is installed to `%LOCALAPPDATA%\Atlas`, with a desktop shortcut
and a Start Menu entry under **Atlas**.

### SmartScreen

The installer is not code-signed with an EV certificate, so the first run on a
new machine may show "Windows protected your PC". Choose **More info → Run
anyway**. This is separate from the update signing described below — updates
are cryptographically verified regardless.

## macOS

Download the `.dmg` for your architecture — `aarch64` for Apple Silicon,
`x64` for Intel — open it, and drag Atlas to Applications.

The app is not notarised, so the first launch needs **right-click → Open**
rather than a double-click, then **Open** in the dialog. Subsequent launches
are normal.

## Linux

Download the `.AppImage`, mark it executable, and run it:

```bash
chmod +x Atlas_<version>_amd64.AppImage
./Atlas_<version>_amd64.AppImage
```

## Updates

Atlas checks for updates a few seconds after launch and shows a pill at the
bottom of the module rail. Clicking it opens the release notes with an
**Install and restart** button; the download applies in place and Atlas
relaunches itself. No reinstall, and on Windows no administrator prompt.

Every update payload is signed with a minisign key whose public half is
compiled into the app. An update that fails signature verification is rejected
rather than installed, so a compromised or corrupted download cannot run.

You can force a check any time from **Settings → Updates → Check now**.

## Uninstalling

- **Windows** — Settings → Apps → Installed apps → Atlas → Uninstall.
- **macOS** — drag Atlas out of Applications.
- **Linux** — delete the AppImage.
